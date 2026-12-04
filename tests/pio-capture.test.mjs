import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lessons,observe,matches} from '../site/course/lessons.mjs';
import {buildCourse} from './c-fixture.mjs';
import {digitalFromWords,decodeDigitalCapture,parseDigitalSerial,digitalPath} from '../site/course/digital-capture.mjs';
import {referenceFor,referenceValues} from '../site/course/reference-design.mjs';
import {snapshot} from '../site/course/run-worker.mjs';
import {physicalSource} from '../site/course/build-physical.mjs';
import {captureCases,capturePattern} from './capture-cases.mjs';
const l=lessons.find(l=>l.id==='pio-capture');
for(const c of [{name:'starter',expected:l.expect,bits:capturePattern(4)},{name:'challenge',edit:[l.challenge.from,l.challenge.to],expected:l.challenge.expect,bits:capturePattern(2)},...captureCases])
test('actual compiled PIO capture: '+c.name,async()=>{
  const {machine}=await buildCourse(c.edit?l.source.replace(...c.edit):l.source,'',c.pioEdit?l.pio.replace(...c.pioEdit):l.pio,l.machine,l.id);
  machine.bus.devices.configure(c.fixture??l.fixture);machine.setInput(3,false);machine.run(l.budget);
  const o=observe(machine),capture=digitalFromWords(machine.readInspectedWords());
  assert.equal(machine.pc,machine.holdAddress,'actual completed return, not exhausted model budget');
  assert.ok(matches(o,c.expected),JSON.stringify({expected:c.expected,actual:o}));
  assert.deepEqual(capture.samples,c.bits);
  const fields=referenceValues(referenceFor(l.id),snapshot(machine));
  assert.equal(fields.find(x=>x.label==='Captured sample count').value,String(c.bits.length));
  assert.equal(machine.bus.advanced.pio.enabled,false);
  assert.equal(machine.bus.pin(3).output,false);assert.equal(machine.bus.pin(15).high,false);
  if(c.expected.captureCount===32)assert.ok(machine.bus.advanced.pio.steps>=96);
});
test('unsupported PIO source does not silently pass as captured data',async()=>{
  const {machine}=await buildCourse(l.source,'',l.pio.replace('in pins, 1','in null, 1'),l.machine,l.id);
  machine.bus.devices.configure(l.fixture);assert.throws(()=>machine.run(l.budget),/Unsupported PIO instruction/);
});
test('validated capture serial record and waveform use captured bits, not intended pattern',()=>{
  const bits=capturePattern(4),line='PIOCAP1,1,32,7,0,'+bits.join('');
  const c=parseDigitalSerial('result=0x00000007\r\n'+line+'\r\n');
  assert.deepEqual(c.samples,bits);assert.equal(c.edges,7);assert.equal(digitalPath([0,1,0]),'M32 60H40.5V22H49V60H57.5');
  assert.deepEqual(parseDigitalSerial('PIOCAP1,3,0,0,0,').samples,[]);
  for(const malformed of ['PIOCAP1,1,33,7,0,'+bits.join(''),'PIOCAP1,1,32,6,0,'+bits.join(''),'PIOCAP1,2,32,7,0,'+bits.join(''),'PIOCAP1,0,0,0,0,','PIOCAP1,1,32,7,0,001'])assert.throws(()=>parseDigitalSerial(malformed),/No complete valid/);
  assert.equal(decodeDigitalCapture([3,1,0,0],[0,1,2]),null);
});
test('physical report reads the actual captured SRAM words and uses identical PIO/GPIO code',()=>{
  const s=physicalSource(l.id,l.source);assert.match(s,/PIOCAP1/);assert.match(s,/capture_meta\[3\],count,capture_meta\[1\],capture_meta\[2\]/);
  assert.match(s,/line\[n\+\+\]='0'\+capture_bits\[i\]/);assert.match(s,/physical_report\(\);/);
  assert.match(s,/REG\(PIO\+0xdc\)=3u<<15/);assert.match(s,/0x40038000u\+4\+4\*3\)=0xd6/);
});
