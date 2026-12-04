import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Fram} from '../site/fram.mjs';
import {I2C_RESET} from '../site/peripherals.mjs';
import {lessons,observe,matches} from '../site/course/lessons.mjs';
import {buildCourse} from './c-fixture.mjs';
import {persistenceCases,committed} from './persistence-cases.mjs';
test('MB85RC256V two-byte pointer, sequential write and repeated-START read at upper boundary',()=>{
  const f=new Fram();
  f.command(0x7f);f.command(0xff);f.command(7);f.command(0x200|8);
  assert.equal(f.bytes[32767],7);assert.equal(f.bytes[0],8);
  f.command(0x7f);f.command(0xff);
  assert.equal(f.command(0x500),7);assert.equal(f.command(0x300),8);
  assert.equal(f.writes,2);assert.equal(f.reads,2);
  assert.throws(()=>f.command(0x700),/two-byte pointer/);
  assert.throws(()=>f.command(0x80),/high bit/);
});
const l=lessons.find(x=>x.id==='fram-log');
async function run(c){
  const {machine}=await buildCourse(c.edit?l.source.replace(...c.edit):l.source,'','',l.machine,l.id);
  machine.bus.devices.configure(c.fixture);machine.run(l.budget);
  assert.equal(machine.pc,machine.holdAddress);
  assert.ok(matches(observe(machine),c.expected),JSON.stringify(observe(machine)));
  assert.deepEqual([...machine.bus.devices.fram.bytes.slice(0,10)],c.bytes);
  assert.ok(machine.bus.devices.fram.bytes.slice(10).every(x=>x===255));
  return machine;
}
for(const c of persistenceCases)test('actual compiled FRAM '+c.name,()=>run(c));
test('external bytes survive reset; explicit copied image recovers in a fresh process, not browser persistence',async()=>{
  const m=await run(persistenceCases[0]),d=m.bus.devices;
  d.reset(I2C_RESET);
  assert.deepEqual([...d.fram.bytes.slice(0,10)],committed);
  const transferred=[...d.fram.bytes.slice(0,10)];
  await run({...persistenceCases.find(c=>c.name==='read-only committed'),fixture:{framPresent:true,framImage:transferred}});
  d.configure(l.fixture);
  assert.ok(d.fram.bytes.every(b=>b===255));
});
