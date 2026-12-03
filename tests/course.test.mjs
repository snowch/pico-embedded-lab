import test from 'node:test';
import assert from 'node:assert/strict';
import {compileC,buildCourse} from './c-fixture.mjs';
import {lessons,modules,observe,matches} from '../site/course/lessons.mjs';
test('all authored lessons have unique IDs, valid module, meaningful edit and check',()=>{
  assert.equal(new Set(lessons.map(l=>l.id)).size,lessons.length);
  for(const l of lessons){
    assert.ok(l.module>=0&&l.module<modules.length);
    assert.ok((l[l.challenge.target??"source"]??"").includes(l.challenge.from),l.id);
    assert.notDeepEqual(l.expect,l.challenge.expect,l.id);
    assert.ok(l.outcome&&l.explanation&&l.challenge.task,l.id);
  }
});
for(const l of lessons)test('real C course: '+l.id+' starter and edited challenge',async()=>{
  async function run(source,expected,pio=l.pio){
    const {machine,object,elf,inspection}=await buildCourse(source,l.assembly,pio,l.machine,l.id);
    const d=new DataView(object.buffer),e=new DataView(elf.buffer);
    assert.equal(d.getUint8(4),1);assert.equal(d.getUint16(16,true),1);
    assert.equal(d.getUint16(18,true),243);assert.equal(e.getUint16(16,true),2);
    assert.match(inspection,/elf32-littleriscv/);assert.match(inspection,l.language==='assembly'?/<_start>:/ : /<main>:/);
    machine.setInput(3,l.inputLevel??false);machine.bus.devices.configure(l.fixture);
    machine.run(l.budget??2000);
    const actual=observe(machine);
    assert.ok(matches(actual,expected),l.id+': '+JSON.stringify({expected,actual}));
  }
  await run(l.source,l.expect);
  if(l.challenge.target==="pio")await run(l.source,l.challenge.expect,l.pio.replace(l.challenge.from,l.challenge.to));
  else await run(l.source.replace(l.challenge.from,l.challenge.to),l.challenge.expect);
});
test('real TinyCC diagnostics, missing main, unresolved external',async()=>{
  for(const source of ['int main( {','int other(void){return 0;}','extern int missing(void); int main(void){return missing();}'])
    await assert.rejects(()=>compileC(source));
});
test('RV32 compiler direct high/rounded addresses, unsigned loads and comparison equality',async()=>{
  const source=`
volatile unsigned char byte=255;
volatile unsigned short half=65535;
int f(unsigned x,unsigned y) {
  volatile unsigned *p=(volatile unsigned *)0x20040ffcu;
  *p=123;
  *(volatile unsigned *)0x20041800u=7;
  return *p + *(volatile unsigned *)0x20041800u + byte + half + (x>=y) + (x<=y);
}
int main(void) {return f(8,8);}`;
  const {machine}=await buildCourse(source);
  machine.run(2000);
  assert.equal(machine.reg[10],65922);
});
