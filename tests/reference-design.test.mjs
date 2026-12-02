import test from 'node:test';
import assert from 'node:assert/strict';
import {referenceDesigns,referenceValues} from '../site/course/reference-design.mjs';
import {lessons} from '../site/course/lessons.mjs';
import {buildCourse} from './c-fixture.mjs';
import {snapshot} from '../site/course/run-worker.mjs';
test('authored reference diagrams are specific, complete and have distinct stages',()=>{
  assert.equal(Object.keys(referenceDesigns).length,16);
  for(const [id,d] of Object.entries(referenceDesigns)){
    assert.ok(lessons.some(l=>l.id===id),id);
    assert.ok(d.question&&d.prepared&&d.why&&d.stages.length>=3&&d.metrics.length>=1,id);
    assert.equal(new Set(d.stages).size,d.stages.length,id);
    assert.ok(referenceValues(d,null).every(x=>x.value==='—'),id);
  }
});
async function run(id,change=s=>s){
  const l=lessons.find(x=>x.id===id),d=referenceDesigns[id];
  const {machine}=await buildCourse(change(l.source),l.assembly,l.pio,{...l.machine,inspectWords:d.words??[]});
  machine.bus.devices.configure(l.fixture);machine.setInput(3,l.inputLevel??false);machine.run(l.budget??2000);
  return {machine,values:referenceValues(d,snapshot(machine))};
}
const find=(v,label)=>v.find(x=>x.label===label).value;
test('focused actual SRAM values follow compiled source edits, not expected constants',async()=>{
  const a=await run('memory-layout'),b=await run('memory-layout',s=>s.replace('initialized = 12','initialized = 57'));
  assert.match(find(a.values,'Initialized SRAM word'),/^12 @ 0x20/);
  assert.match(find(a.values,'Zeroed SRAM word after update'),/^5 @ 0x20/);
  assert.match(find(b.values,'Initialized SRAM word'),/^57 @ 0x20/);assert.equal(find(b.values,'Returned sum'),'62');
  const c=await run('compare-memory',s=>s.replaceAll('value','renamed'));
  assert.equal(find(c.values,'Actual SRAM value'),'Symbol unavailable');assert.equal(c.machine.reg[10],42);
});
test('GPIO gate, timer trace, machine trap and ADC DMA values come from the executed model',async()=>{
  const a=await run('pad-isolation');assert.equal(find(a.values,'GPIO25 isolation'),'Isolated');
  assert.equal(find(a.values,'Modeled LED state'),'Off');
  const b=await run('pad-isolation',s=>s.replace('0x156','0x56'));assert.equal(find(b.values,'Modeled LED state'),'On');
  const t=await run('timer-c');assert.ok(Number(find(t.values,'Release → OUT write (model ticks)'))>=64);
  const irq=await run('machine-timer-irq');assert.equal(find(irq.values,'Last model trap cause'),'0x80000007');
  assert.match(find(irq.values,'Actual ISR count in SRAM'),/^1 @ 0x20/);
  const scope=await run('scope-dma');assert.equal(find(scope.values,'DMA word transfers'),'32');assert.equal(find(scope.values,'Captured samples'),'32');
});
