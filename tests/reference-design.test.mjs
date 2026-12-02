import test from 'node:test';
import assert from 'node:assert/strict';
import {referenceDesigns,referenceValues} from '../site/course/reference-design.mjs';
import {lessons} from '../site/course/lessons.mjs';
import {buildCourse} from './c-fixture.mjs';
import {snapshot} from '../site/course/run-worker.mjs';
test('authored reference diagrams are specific, complete and have distinct stages',()=>{
  assert.equal(Object.keys(referenceDesigns).length,40);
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
test('focused peripheral metrics read actual register and transport state',async()=>{
  const adc=await run('adc-scale',s=>s.replace('3300u','3000u'));
  assert.equal(find(adc.values,'ADC conversion code'),'2048');assert.equal(find(adc.values,'Computed estimate (mV)'),'1500');
  const pwm=await run('pwm-dimmer',s=>s.replace('pwm(15,4)','pwm(15,12)'));
  assert.equal(find(pwm.values,'Compare B (counts)'),'12');assert.equal(find(pwm.values,'Programmed duty'),'75%');
  const uart=await run('uart-terminal',s=>s.replace('"Pico"','"Lab"'));assert.equal(find(uart.values,'UART TX bytes'),'"Lab"');
  const i2c=await run('i2c-nack');assert.equal(find(i2c.values,'Configured target'),'0x49');assert.equal(find(i2c.values,'Transmit abort observed'),'Yes');
  const spi=await run('spi-log',s=>s.replace('xfer(42)','xfer(99)'));assert.equal(find(spi.values,'Readback byte'),'99');
});
test('bounded SRAM array observations reflect actual DMA and ring-buffer writes',async()=>{
  const ring=await run('ring-buffer');assert.equal(find(ring.values,'Actual SRAM slots'),'[5,6,3,4]');
  const dma=await run('dma-copy',s=>s.replace('copy(src,dst,4)','copy(src,dst,3)'));
  assert.equal(find(dma.values,'Destination words'),'[3,7,11,0]');assert.equal(find(dma.values,'Remaining count'),'0');
  const fill=await run('dma-fill');assert.equal(find(fill.values,'Actual destination words'),'[9,9,9,9]');
  const core=await run('multicore-atomic');assert.match(find(core.values,'Actual shared counter'),/^18 @ 0x20/);
});
