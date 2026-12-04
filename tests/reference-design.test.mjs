import test from 'node:test';
import assert from 'node:assert/strict';
import {referenceDesigns,referenceValues} from '../site/course/reference-design.mjs';
import {lessons} from '../site/course/lessons.mjs';
import {buildCourse} from './c-fixture.mjs';
import {snapshot} from '../site/course/run-worker.mjs';
test('authored reference diagrams are specific, complete and have distinct stages',()=>{
  assert.equal(Object.keys(referenceDesigns).length,72);
  for(const [id,d] of Object.entries(referenceDesigns)){
    assert.ok(lessons.some(l=>l.id===id),id);
    assert.ok(d.question&&d.prepared&&d.why&&d.stages.length>=3&&d.metrics.length>=1,id);
    assert.equal(new Set(d.stages).size,d.stages.length,id);
    assert.ok(referenceValues(d,null).every(x=>x.value==='—'),id);
  }
});
async function run(id,change=s=>s){
  const l=lessons.find(x=>x.id===id),d=referenceDesigns[id];
  const {machine}=await buildCourse(change(l.source),l.assembly,l.pio,{...l.machine,inspectWords:d.words??[]},l.id);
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
test('every RV32 and assembly lesson has a specific authored concept and observation contract',async()=>{
  const {armDesigns,baselineDesigns}=await import('../site/shared/assembly-designs.mjs');
  const {armLessons}=await import('../site/arm/lessons.mjs');
  assert.deepEqual(Object.keys(referenceDesigns).sort(),lessons.map(l=>l.id).sort());
  assert.deepEqual(Object.keys(armDesigns).sort(),armLessons.map(l=>l.id).sort());
  assert.deepEqual(Object.keys(baselineDesigns).sort(),['baseline','input','led','timer']);
});
test('systems observations are actual signed SRAM values and UART-driven practice state',async()=>{
  const ml=await run('ml-quantized',s=>s.replace('2,-1,4','2,-1,2'));
  assert.equal(find(ml.values,'Actual signed weights'),'[2,-1,2]');assert.equal(find(ml.values,'Returned accumulator'),'6');
  const auth=await run('telemetry-auth',s=>s.replace('AT+AUTH=LAB','AT+AUTH=BAD'));
  assert.match(find(auth.values,'Observed command log'),/AT\+AUTH=BAD/);
  assert.equal(find(auth.values,'Accepted practice records'),'[]');assert.equal(find(auth.values,'Returned ACK flag'),'0');
  const sensor=await run('station-sensor',s=>s.replace('raw>=2000','raw>=3000'));
  assert.equal(find(sensor.values,'ADC conversion code'),'2500');assert.equal(find(sensor.values,'UART TX category'),'"L"');
});
test('Thumb SRAM word inspection reads actual edited ELF data',async()=>{
  const {buildArmModel}=await import('./arm-fixture.mjs');
  const {ArmMachine}=await import('../site/arm/machine.mjs');
  const {armLessons}=await import('../site/arm/lessons.mjs');
  const l=armLessons.find(x=>x.id==='arm-memory');
  const result=await buildArmModel(l.source.replace('.word 35','.word 23'));
  const m=new ArmMachine(result.elf,{inspectValue:true});m.run(200);
  assert.equal(m.reg[0],30);assert.equal(m.inspectedValue().value.value,30);
});
test('typed scalar formatting preserves raw unsigned bit pattern and negative signed meaning',async()=>{
  const {formatScalar,referenceState}=await import('../site/course/reference-design.mjs');
  const negative=await run('temperature-fixed',s=>s.replace('250 +','-250 +'));
  assert.equal(negative.machine.reg[10]>>>0,0xffffff36);
  assert.equal(find(negative.values,'Illustrative result (tenths)'),'-202');
  const ml=await run('ml-quantized',s=>s.replace('acc=1','acc=-20'));
  assert.equal(find(ml.values,'Returned accumulator'),'-11');
  const unsigned=await run('adc-scale',s=>s.replace('(raw*3300u)/4095u','0xffffffffu'));
  assert.equal(find(unsigned.values,'Computed estimate (mV)'),'4294967295');
  assert.equal(formatScalar(0xffffffff,'i32'),'-1');
  assert.equal(formatScalar(0xffffffff,'u32'),'4294967295');
  assert.equal(formatScalar(0xffffffff,'hex'),'0xffffffff');
  for(const d of Object.values(referenceDesigns))for(const [label,key,format] of d.metrics)
    if(key==='result')assert.ok(['u32','i32'].includes(format),label);
  assert.match(referenceState({pc:0x20000000,steps:0}),/Paused at model entry/);
  assert.match(referenceState({pc:0x20000004,steps:1}),/Paused after 1/);
  assert.match(referenceState({pc:0x20000008,steps:2000}),/Paused at the model hold loop/);
  assert.match(referenceState({pc:0x20000004,steps:1},'fault'),/stopped on a fault/);
});

test('step/budget observations do not present incomplete returns, flags or final registers as completed outcomes',async()=>{
  const {displayReferenceValues}=await import('../site/course/reference-design.mjs');
  const {armDesigns}=await import('../site/shared/assembly-designs.mjs');
  const s={returned:false,pc:0x20000000,steps:0,observed:{result:0},reg:Array(16).fill(0)};
  s.reg[13]=0x20082000;s.reg[14]=0x20000009;
  assert.deepEqual(displayReferenceValues(armDesigns['arm-call'],s),[
    {label:'Current result register (not completed)',value:'0'},
    {label:'Current stack pointer',value:'0x20082000'},
    {label:'Current link register',value:'0x20000009'}
  ]);
  assert.deepEqual(displayReferenceValues(referenceDesigns['mixed-kernel'],s),[
    {label:'Comparison not yet complete',value:'—'},
    {label:'Current result register (not completed)',value:'0'}
  ]);
  const complete={...s,returned:true,observed:{result:1}};
  assert.deepEqual(displayReferenceValues(referenceDesigns['mixed-kernel'],complete),[
    {label:'Computed equality flag',value:'True (1)'},{label:'Returned flag',value:'1'}
  ]);
});
