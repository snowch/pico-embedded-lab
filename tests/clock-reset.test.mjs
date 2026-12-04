import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {CLOCKS} from '../site/clocks.mjs';
import {RESETS} from '../site/board-bus.mjs';
import {PWM,PWM_RESET} from '../site/peripherals.mjs';
import {lessons,observe,matches} from '../site/course/lessons.mjs';
import {displayReferenceValues,referenceFor} from '../site/course/reference-design.mjs';
import {snapshot} from '../site/course/run-worker.mjs';
import {buildCourse} from './c-fixture.mjs';

const root=new URL('../.reference-sdk/src/rp2350/hardware_regs/include/hardware/regs/',import.meta.url);
const hdr=async name=>readFile(new URL(name+'.h',root),'utf8');
const [map,clocks,resets,pwm]=await Promise.all(['addressmap','clocks','resets','pwm'].map(hdr));
const macro=(h,name)=>{
  const m=h.match(new RegExp('^#define\\s+'+name+'\\s+_u\\((0x[0-9a-f]+)\\)','mi'));
  assert.ok(m,name);return Number(m[1]);
};
const c=name=>macro(clocks,'CLOCKS_CLK_GPOUT0_'+name);
const l=lessons.find(x=>x.id==='clock-reset');
const make=async(source=l.source)=>(await buildCourse(source,'','',l.machine,l.id)).machine;

test('pinned SDK register offsets, masks, reset values, and selected source constants',async()=>{
  const m=await make(),r=a=>m.memory(a,4);
  assert.equal(CLOCKS,macro(map,'CLOCKS_BASE'));
  assert.equal(c('CTRL_OFFSET'),0);assert.equal(c('DIV_OFFSET'),4);assert.equal(c('SELECTED_OFFSET'),8);
  assert.equal(r(CLOCKS),c('CTRL_RESET'));assert.equal(r(CLOCKS+4),c('DIV_RESET'));assert.equal(r(CLOCKS+8),c('SELECTED_RESET'));
  assert.equal(c('CTRL_ENABLE_BITS'),0x800);assert.equal(c('CTRL_ENABLED_BITS'),0x10000000);
  assert.equal(c('CTRL_AUXSRC_BITS'),0x1e0);assert.equal(c('CTRL_AUXSRC_VALUE_CLK_SYS'),8);assert.equal(c('CTRL_AUXSRC_VALUE_CLK_REF'),11);
  assert.equal(c('DIV_INT_BITS'),0xffff0000);assert.equal(c('DIV_FRAC_BITS'),65535);
  assert.equal(macro(resets,'RESETS_RESET_PWM_BITS'),PWM_RESET);assert.equal(macro(resets,'RESETS_RESET_DONE_PWM_BITS'),PWM_RESET);
  assert.equal(macro(pwm,'PWM_CH0_TOP_OFFSET'),0x10);assert.equal(macro(pwm,'PWM_CH0_TOP_RESET'),65535);
});
test('real MMIO aliases, read-only status, strict unsupported clock accesses and PWM reset independence',async()=>{
  const m=await make(),r=a=>m.memory(a,4),w=(a,v)=>m.memory(a,4,true,v);
  w(CLOCKS,11<<5);w(CLOCKS+4,0x78000);w(CLOCKS+0x2000,0x800);
  assert.equal(r(CLOCKS),0x10000960);assert.equal(r(CLOCKS+8),1);
  assert.throws(()=>w(CLOCKS,8<<5),/Disable CLK_GPOUT0/);
  assert.throws(()=>w(CLOCKS+0x2000,0x10000000),/Unsupported CLK_GPOUT0_CTRL/);
  assert.throws(()=>w(CLOCKS+0x2000,0x400),/Unsupported CLK_GPOUT0_CTRL/);
  assert.throws(()=>w(CLOCKS+8,1),/Unimplemented CLOCKS/);
  assert.throws(()=>r(CLOCKS+0xc),/Unimplemented CLOCKS/);
  assert.throws(()=>m.memory(CLOCKS,2),/Unsupported MMIO width/);
  assert.throws(()=>r(CLOCKS+0x2000),/Unsupported alias read/);
  assert.throws(()=>w(CLOCKS+4,0x8000),/zero integer/);
  w(CLOCKS+0x3000,0x800);assert.equal(r(CLOCKS),0x160);
  assert.throws(()=>w(CLOCKS,1<<5),/Unsupported CLK_GPOUT0 source/);
  w(CLOCKS+0x1004,0x8000);assert.equal(r(CLOCKS+4),0x70000);
  w(RESETS+0x3000,PWM_RESET);w(PWM+0x10,123);
  assert.equal(r(PWM+0x10),123);assert.equal(r(RESETS+8)&PWM_RESET,PWM_RESET);
  w(RESETS+0x2000,PWM_RESET);assert.equal(r(RESETS+8)&PWM_RESET,0);
  assert.throws(()=>r(PWM+0x10),/held in reset/);
  w(RESETS+0x3000,PWM_RESET);assert.equal(r(PWM+0x10),65535);
  assert.equal(r(CLOCKS+4),0x70000);
  const fresh=await make();assert.equal(fresh.memory(CLOCKS,4),0);assert.equal(fresh.memory(CLOCKS+4,4),0x10000);
});
for(const [edit,div] of [[false,4],[true,8]])test('actual compiled clock/reset snapshots '+div,async()=>{
  const m=await make(edit?l.source.replace(l.challenge.from,l.challenge.to):l.source);
  m.run(l.budget);assert.equal(m.pc,m.holdAddress);
  const actual=observe(m),want=edit?l.challenge.expect:l.expect;
  assert.ok(matches(actual,want),JSON.stringify(actual));
  assert.deepEqual(m.readInspectedWords().clock_state.values,[0x10000900,(div<<16)|0x8000,1,123,0,1,65535,(div<<16)|0x8000,0x100,1]);
  assert.equal(m.memory(CLOCKS,4),0);assert.equal(m.memory(CLOCKS+4,4),0x10000);
  assert.equal(m.memory(PWM+0x10,4),65535);
});
test('invalid divider exits without clock or PWM configuration',async()=>{
  const m=await make(l.source.replace('divisor=4','divisor=0'));
  m.run(l.budget);assert.equal(m.reg[10]>>>0,0xffffffff);assert.equal(m.pc,m.holdAddress);
  assert.equal(m.memory(CLOCKS,4),0);assert.equal(m.memory(CLOCKS+4,4),0x10000);
  assert.equal(m.memory(RESETS+8,4)&PWM_RESET,0);
  assert.equal(observe(m).clockControl,undefined);
  assert.equal(displayReferenceValues(referenceFor(l.id),snapshot(m)).find(x=>x.label==='GPOUT0 control while enabled').value,'—');
});
