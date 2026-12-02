import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {build} from './build-fixture.mjs';
import {BoardMachine} from '../site/board-machine.mjs';
import {boardLessons} from '../site/board-lessons.mjs';
import {RAM,RESETS,IO_BANK0,PADS_BANK0,SIO,TIMER0,IO_RESET,PADS_RESET,TIMER_RESET} from '../site/board-bus.mjs';

const root=new URL('../.reference-sdk/src/rp2350/hardware_regs/include/hardware/regs/',import.meta.url);
function macro(content,name){
  const m=content.match(new RegExp('^#define\\s+'+name+'\\s+_u\\((0x[0-9a-f]+)\\)','mi'));
  assert.ok(m,'Missing SDK macro '+name);return Number(m[1]);
}
const hdr=async name=>readFile(new URL(name+'.h',root),'utf8');
const [map,resets,io,pads,timer]=await Promise.all(['addressmap','resets','io_bank0','pads_bank0','timer'].map(hdr));
const program=source=>build(source,BoardMachine);
const make=()=>program(boardLessons.led.source);
const bit=1<<25;
test('SDK-header addresses, reset masks and documented pad/mux reset values',async()=>{
  const m=await make();
  for(const [name,v] of Object.entries({RESETS,IO_BANK0,PADS_BANK0,SIO,TIMER0}))
    assert.equal(v,macro(map,name+'_BASE'));
  assert.equal(m.memory(RESETS,4),macro(resets,'RESETS_RESET_RESET'));
  assert.equal(m.memory(RESETS+8,4),macro(resets,'RESETS_RESET_DONE_RESET'));
  for(const [name,v] of Object.entries({IO_BANK0:IO_RESET,PADS_BANK0:PADS_RESET,TIMER0:TIMER_RESET}))
    assert.equal(v,macro(resets,'RESETS_RESET_'+name+'_BITS'));
  assert.throws(()=>m.memory(IO_BANK0+0xcc,4),/held in reset/);
  m.memory(RESETS+0x3000,4,true,IO_RESET|PADS_RESET|TIMER_RESET);
  assert.equal(m.memory(RESETS+8,4),IO_RESET|PADS_RESET|TIMER_RESET);
  for(const p of [0,3,25,31]){
    const name='GPIO'+p;
    const ctrl=macro(io,'IO_BANK0_'+name+'_CTRL_OFFSET'),pad=macro(pads,'PADS_BANK0_'+name+'_OFFSET');
    assert.equal(m.memory(IO_BANK0+ctrl,4),macro(io,'IO_BANK0_'+name+'_CTRL_RESET'));
    assert.equal(m.memory(PADS_BANK0+pad,4),macro(pads,'PADS_BANK0_'+name+'_RESET'));
  }
  assert.equal(m.memory(TIMER0+macro(timer,'TIMER_TIMERAWL_OFFSET'),4),0);
});
test('actual GNU program configures reset, mux, pads, direction and latch',async()=>{
  const m=await make();assert.equal(m.led,false);m.run(100);
  assert.equal(m.led,true);assert.equal(m.out,bit);assert.equal(m.oe,bit);
  assert.deepEqual(m.trace.map(t=>t.address),[RESETS+0x3000,IO_BANK0+0xcc,PADS_BANK0+0x68,SIO+0x38,SIO+0x18]);
  assert.equal(m.reg[0],0);
  // Pin isolation and output disable must gate actual pad state, not just SIO latch.
  for(const mask of [0x100,0x80]){
    m.memory(PADS_BANK0+0x2000+0x68,4,true,mask);
    assert.equal(m.led,false);assert.equal(m.out,bit);
    m.memory(PADS_BANK0+0x3000+0x68,4,true,mask);assert.equal(m.led,true);
  }
  m.memory(IO_BANK0+0xcc,4,true,31);assert.equal(m.led,false);
  m.memory(IO_BANK0+0xcc,4,true,5);assert.equal(m.led,true);
  m.memory(RESETS+0x2000,4,true,IO_RESET);assert.equal(m.led,false);
  m.memory(RESETS+0x3000,4,true,IO_RESET);
  assert.equal(m.memory(IO_BANK0+0xcc,4),31);assert.equal(m.led,false);
});
test('source alternatives turn latch on but pin remains isolated, or skip mux',async()=>{
  for(const code of [boardLessons.led.source.replace('0x56','0x156'),boardLessons.led.source.replace('li t1, 5\n','li t1, 31\n')]){
    const m=await program(code);m.run(100);
    assert.equal(m.out,bit);assert.equal(m.led,false);
  }
});
test('button input has deterministic driven and floating levels, requires IE and isolation clear',async()=>{
  const m=await program(boardLessons.input.source);m.run(100);assert.equal(m.led,false);
  m.setInput(3,true);m.run(100);assert.equal(m.led,true);
  m.setInput(3,false);m.run(100);assert.equal(m.led,false);
  m.setInput(3,true);m.memory(PADS_BANK0+0x3010,4,true,0x40);m.run(100);assert.equal(m.led,false);
  m.memory(PADS_BANK0+0x2010,4,true,0x40);m.run(100);assert.equal(m.led,true);
  m.setInput(3,null);m.memory(PADS_BANK0+0x3010,4,true,4);m.memory(PADS_BANK0+0x2010,4,true,8);
  m.run(100);assert.equal(m.led,true);
});
test('deterministic timer ticks, pause and GPIO toggle via actual program',async()=>{
  const m=await program(boardLessons.timer.source);m.run(250);
  assert.ok(m.trace.filter(t=>t.address===SIO+0x28).length>=2);
  const old=m.memory(TIMER0+0x28,4);m.run(10);assert.equal(m.memory(TIMER0+0x28,4),old+10);
  m.memory(TIMER0+0x30,4,true,1);const frozen=m.memory(TIMER0+0x28,4);m.run(100);
  assert.equal(m.memory(TIMER0+0x28,4),frozen);
  m.memory(RESETS+0x2000,4,true,TIMER_RESET);m.memory(RESETS+0x3000,4,true,TIMER_RESET);
  assert.equal(m.memory(TIMER0+0x28,4),0);
  const slower=await program(boardLessons.timer.source.replace('li t4, 64','li t4, 128'));
  slower.run(250);assert.ok(slower.trace.filter(t=>t.address===SIO+0x28).length<m.trace.filter(t=>t.address===SIO+0x28).length);
});
test('strict unsupported MMIO/ISA rejection and deterministic fresh reset',async()=>{
  const m=await make();m.run(100);
  assert.throws(()=>m.memory(0x40010000,4),/Unimplemented/);
  assert.throws(()=>m.memory(IO_BANK0+0xcc,2),/width/);
  assert.throws(()=>m.memory(IO_BANK0+0xcc,4,true,8),/Unsupported GPIO/);
  assert.throws(()=>m.memory(RESETS+0x3000,4,true,2),/Unsupported reset/);
  assert.throws(()=>m.memory(TIMER0+0x28,4),/held in reset/);
  for(const word of [0xffffffff,0x020000b3,0x0000100f,0x00000073,0x00100073]){
    const x=await program('.text\n.globl main\nmain:\n.word '+word);
    assert.throws(()=>x.step(),/Unsupported or illegal/);assert.equal(x.pc,RAM);
  }
  const fresh=await make();assert.equal(fresh.led,false);assert.equal(fresh.out,0);assert.equal(fresh.steps,0);
});
test('timer delay edit yields actual transition intervals and cumulative counts beyond bounded trace',async()=>{
  const fast=await program(boardLessons.timer.source), slow=await program(boardLessons.timer.source.replace('li t4, 64','li t4, 128'));
  for(const m of [fast,slow]){
    m.run(2000);
    assert.equal(m.bus.modelTicks,2000);
    const t=m.bus.ledTimeline;
    assert.ok(t.count>0&&t.recent.length<=16);
    assert.equal(t.recent.at(-1).tick,t.lastTick);
    assert.equal(t.recent.at(-1).level,m.led);
    for(let i=1;i<t.recent.length;i++){
      assert.notEqual(t.recent[i].level,t.recent[i-1].level);
      assert.equal(t.recent[i].delta,t.recent[i].tick-t.recent[i-1].tick);
      assert.ok(t.recent[i].delta>0);
    }
    const writes=m.trace.filter(x=>x.address===SIO+0x28);
    assert.equal(writes.at(-1).tick,t.lastTick);
    assert.equal(writes.at(-1).led,m.led);
  }
  const a=fast.bus.ledTimeline,b=slow.bus.ledTimeline;
  assert.ok(a.count>b.count);assert.ok(b.lastInterval>a.lastInterval);
  assert.ok(a.lastInterval>=64&&a.lastInterval<80);
  assert.ok(b.lastInterval>=128&&b.lastInterval<144);
  fast.run(2000);assert.ok(a.count>32);assert.equal(a.recent.length,16);assert.equal(fast.trace.length,32);
  assert.equal(fast.bus.modelTicks,4000);
});
