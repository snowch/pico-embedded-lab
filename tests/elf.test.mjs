import test from 'node:test';
import assert from 'node:assert/strict';
import {RP2350,RAM,SIZE,SIO} from '../site/rp2350.mjs';

// Minimal valid ELF, constructed independently of GNU ld to exercise parser boundaries.
function elf(words=[0x00000013], mutate=()=>{}) {
  const bytes=new Uint8Array(128+words.length*4);
  const d=new DataView(bytes.buffer);
  const w=(p,v)=>d.setUint32(p,v,true);
  const h=(p,v)=>d.setUint16(p,v,true);
  w(0,0x464c457f);bytes.set([1,1,1],4);h(16,2);h(18,243);w(20,1);
  w(24,RAM);w(28,52);h(40,52);h(42,32);h(44,1);
  w(52,1);w(56,128);w(60,RAM);w(64,RAM);w(68,words.length*4);
  w(72,words.length*4+8);w(76,7);w(80,4);
  words.forEach((v,i)=>w(128+i*4,v));mutate(w,h,bytes);
  return bytes;
}
test('ELF zero-fills BSS and validates memory boundaries',()=>{
  const m=new RP2350(elf());
  assert.equal(m.memory(RAM,4),0x13);
  assert.equal(m.memory(RAM+4,4),0);
  m.memory(RAM+SIZE-1,1,true,0xff);
  assert.equal(m.memory(RAM+SIZE-1,1),255);
  assert.throws(()=>m.memory(RAM+SIZE,1),/Unimplemented/);
  assert.throws(()=>m.memory(RAM,3),/width/);
  assert.throws(()=>m.memory(0x100000000+RAM,4),/Invalid memory address/);
});
for (const [name,mutate,msg] of [
  ['bad ELF version',(w,h,b)=>b[6]=0,/ELF32/],
  ['bad ELF header size',(w,h)=>h(40,0),/ELF32/],
  ['compressed flag',w=>w(36,1),/flags/],
  ['bad program table',w=>w(28,0xffffffff),/header table/],
  ['empty program table',(w,h)=>h(44,0),/header table/],
  ['file overrun',w=>w(56,0xffffffff),/bounds/],
  ['empty segment with file contents',w=>w(72,0),/bounds/],
  ['physical address differs',w=>w(64,RAM+4),/bounds/],
  ['segment exceeds RAM',w=>w(72,SIZE+1),/bounds/],
  ['non-power-of-two alignment',w=>w(80,3),/alignment/],
  ['misaligned offset',w=>w(80,256),/alignment/],
  ['entry in BSS',w=>w(24,RAM+4),/entry/],
  ['non-executable entry',w=>w(76,6),/entry/],
  ['misaligned entry',w=>w(24,RAM+2),/entry/],
  ['overlapping segments',(w,h)=>{h(44,2);w(84,1);w(88,128);w(92,RAM);w(96,RAM);w(100,4);w(104,4);w(108,7);w(112,4);},/Overlapping/],
]) test('reject '+name,()=>assert.throws(()=>new RP2350(elf([0x13],mutate)),msg));

test('illegal/unsupported instruction faults without architectural writeback',()=>{
  for(const word of [0xffffffff,0x020000b3,0x0000100f,0x00000073,0x00100073,0x02001093]){
    const m=new RP2350(elf([word]));
    const before=m.reg.slice();
    assert.throws(()=>m.step(),/Unsupported or illegal/);
    assert.deepEqual(m.reg,before);assert.equal(m.pc,RAM);assert.equal(m.steps,0);
  }
});
test('misaligned jump target faults before link register changes',()=>{
  const m=new RP2350(elf([0x002000ef])); // jal ra,+2
  assert.throws(()=>m.step(),/Misaligned instruction target/);
  assert.equal(m.reg[1],0);assert.equal(m.pc,RAM);assert.equal(m.steps,0);
});
test('fence in single-core model advances PC; x0 ignores writes',()=>{
  const m=new RP2350(elf([0x0ff0000f,0x00100013]));
  m.run(2);assert.equal(m.pc,RAM+8);assert.equal(m.reg[0],0);
  for(const n of [0,-1,1.5,100001])assert.throws(()=>m.run(n),/budget/);
});
test('SIO exact access widths and unsupported writes',()=>{
  const m=new RP2350(elf());
  assert.equal(m.memory(SIO,4),0);
  assert.throws(()=>m.memory(SIO,4,true,1),/Unimplemented/);
  assert.throws(()=>m.memory(SIO+0x18,4),/Unimplemented/);
  assert.throws(()=>m.memory(SIO+0x10,2,true,1),/Unimplemented/);
  assert.equal(m.out,0);
});
