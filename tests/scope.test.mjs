import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildCourse} from './c-fixture.mjs';
import {lessons} from '../site/course/lessons.mjs';
import {decodeCapture,parseSerialCapture} from '../site/course/scope-data.mjs';
import {ADC} from '../site/peripherals.mjs';
import {DMA} from '../site/advanced-devices.mjs';
import {RAM,RESETS} from '../site/board-bus.mjs';

const lesson=id=>lessons.find(l=>l.id===id);
async function run(id,edit=s=>s,wave='square'){
  const l=lesson(id),{machine}=await buildCourse(edit(l.source),'','',l.machine);
  machine.bus.devices.configure({...l.fixture,scopeWave:wave});
  machine.run(l.budget);return machine;
}
test('compiled polling writes actual SRAM capture; timer interval edit changes window',async()=>{
  const a=await run('scope-poll'),b=await run('scope-poll',s=>s.replace('INTERVAL 250','INTERVAL 500'));
  const x=a.scopeCapture(),y=b.scopeCapture();
  assert.equal(x.count,32);assert.equal(x.max-x.min,3000);
  assert.equal(x.mode,0);assert.equal(a.bus.advanced.dma.transferred,0);
  assert.ok(y.times.at(-1)>x.times.at(-1)*1.9);
  assert.notDeepEqual(x.samples,y.samples);
  for(let i=0;i<x.count;i++)assert.equal(x.samples[i],a.bus.access(a.scopeAddress+(9+i)*4,4));
});
test('compiled paced DMA capture changes with source, threshold and generated waveform',async()=>{
  const a=await run('scope-dma'),x=a.scopeCapture();
  assert.equal(a.bus.advanced.dma.transferred,32);assert.equal(x.mode,1);
  assert.deepEqual(x.times,Array.from({length:32},(_,i)=>250*i));
  assert.equal(x.max-x.min,3000);assert.notEqual(x.trigger,null);
  const b=await run('scope-dma',s=>s.replace('THRESHOLD 2000','THRESHOLD 3900'));
  assert.deepEqual(b.scopeCapture().samples,x.samples);assert.equal(b.scopeCapture().trigger,null);
  const c=await run('scope-dma',s=>s.replace('FALLING 0','FALLING 1'));
  assert.equal(c.scopeCapture().falling,true);assert.notEqual(c.scopeCapture().trigger,x.trigger);
  const d=await run('scope-dma',s=>s,'dc');assert.equal(d.reg[10],0);assert.equal(d.scopeCapture().trigger,null);
  assert.deepEqual(d.scopeCapture().samples,Array(32).fill(1800));
  const e=await run('scope-dma',s=>s,'triangle');assert.ok(new Set(e.scopeCapture().samples).size>4);
});
test('ADC FIFO DREQ waits for conversion; validates scope-only register subset',async()=>{
  const l=lesson('scope-dma'),{machine:m}=await buildCourse(l.source,'','',l.machine);
  const w=(a,v)=>m.bus.access(a,4,true,v),r=a=>m.bus.access(a,4);
  w(RESETS+0x3000,5);w(ADC,1);w(ADC+8,0x01000009);w(ADC+0x10,(12000-1)<<8);
  w(DMA,ADC+0xc);w(DMA+4,RAM+0x60000);w(DMA+8,2);w(DMA+12,(48<<17)|0x49);
  for(let i=0;i<20;i++)m.bus.tick();assert.equal(m.bus.advanced.dma.transferred,0);
  w(ADC,9);for(let i=0;i<4;i++)m.bus.tick();assert.equal(m.bus.advanced.dma.transferred,1);
  for(let i=0;i<249;i++)m.bus.tick();assert.equal(m.bus.advanced.dma.transferred,1);
  m.bus.tick();assert.equal(m.bus.advanced.dma.transferred,2);
  w(ADC,1);assert.ok(r(ADC+8)&0x100);assert.equal(r(ADC+0xc),0);assert.ok(r(ADC+8)&0x400);
  w(ADC+8,0x01000409);assert.equal(r(ADC+8)&0x400,0);
  assert.throws(()=>w(ADC+0x10,1),/integral/);
  w(DMA,RAM+0x100);w(DMA+8,1);assert.throws(()=>w(DMA+12,(48<<17)|0x49),/fixed ADC FIFO/);
});
test('scope SDK register subset corresponds to pinned RP2350 headers',async()=>{
  const root=new URL('../.reference-sdk/src/rp2350/hardware_regs/include/hardware/regs/',import.meta.url);
  const [adc,dreq,dma]=await Promise.all(['adc','dreq','dma'].map(n=>readFile(new URL(n+'.h',root),'utf8')));
  for(const [text,name,value] of [[adc,'ADC_CS_START_MANY_BITS',8],[adc,'ADC_FCS_DREQ_EN_BITS',8],[adc,'ADC_FIFO_OFFSET',12],[adc,'ADC_DIV_OFFSET',16],[dma,'DMA_CHAN_ABORT_OFFSET',0x464]]){
    const match=text.match(new RegExp('^#define\\s+'+name+'\\s+_u\\((0x[0-9a-f]+)\\)','mi'));
    assert.equal(Number(match?.[1]),value);
  }
  assert.match(dreq,/#define DREQ_ADC 48/);
});
test('serial transport accepts only complete internally consistent captures',async()=>{
  const m=await run('scope-dma'),c=m.scopeCapture();
  const words=Array.from({length:137},(_,i)=>m.bus.access(m.scopeAddress+i*4,4));
  assert.deepEqual(decodeCapture(words),c);
  const line='SCOPE1,'+[...words.slice(0,9),...c.samples.flatMap((v,i)=>[v,c.times[i]])].join(',');
  assert.deepEqual(parseSerialCapture('result=0x00000bb8\r\n'+line+'\n'),c);
  for(const bad of [line.slice(0,-6),line.replace('SCOPE1,32','SCOPE1,65'),line.replace(',500,3500,',',0,3500,'),'SCOPE1,1,2,3','a'.repeat(16385)])assert.throws(()=>parseSerialCapture(bad));
});
test('invalid capture edits fail explicitly without drawing partial bytes',async()=>{
  const m=await run('scope-poll',s=>s.replace('COUNT 32','COUNT 65'));
  assert.equal(m.reg[10],0xffffffff);assert.equal(m.scopeCapture(),null);
});
