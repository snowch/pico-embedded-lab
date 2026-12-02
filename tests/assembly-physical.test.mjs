import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildPhysical} from './firmware-fixture.mjs';
import {buildArmFirmware,buildArmModel} from './arm-fixture.mjs';
import {physicalRvAssembly} from '../site/firmware/assembly-profiles.mjs';
import {physicalArmSource} from '../site/arm/physical.mjs';
import {pico2Uf2} from '../site/vendor/pico2/uf2.js';
import {rvCases,armCases} from './assembly-physical-cases.mjs';
import {build} from './build-fixture.mjs';
const same=(a,b)=>Buffer.from(a).equals(Buffer.from(b));
function check(x,arm){
  const elf=new DataView(x.elf.buffer,x.elf.byteOffset,x.elf.byteLength);
  assert.equal(elf.getUint16(18,true),arm?40:243);
  const entry=elf.getUint32(24,true);
  assert.ok(entry>=0x10000000&&entry<0x10400000);
  if(arm){assert.equal(entry&1,1);assert.equal(elf.getUint32(36,true)>>>24,5);}
  for(let off=0;off<x.firmware.length;off+=512){
    const u=new DataView(x.firmware.buffer,x.firmware.byteOffset+off,512);
    assert.equal(u.getUint32(0,true),0x0a324655);
    assert.equal(u.getUint32(28,true),off===0?0xe48bff57:arm?0xe48bff59:0xe48bff5a);
  }
  assert.match(x.inspection,/<lab_main>:/);
}
for(const l of rvCases)test('matched physical RV32 assembly '+l.id,async()=>{
  const a=physicalRvAssembly(l.id,l.source),b=physicalRvAssembly(l.id,l.source.replace(l.from,l.to));
  const starter=await buildPhysical(a,{inspectionSymbol:'lab_main'}),edited=await buildPhysical(b,{inspectionSymbol:'lab_main'});
  for(const x of [starter,edited])check(x,false);
  assert.ok(!same(starter.elf,edited.elf)&&!same(starter.firmware,edited.firmware));
  if(l.id==='timer'){assert.match(a,/li t4, 640000/);assert.match(b,/li t4, 1280000/);}
});
for(const l of armCases)test('matched physical ARM assembly '+l.id,async()=>{
  const a=await buildArmFirmware(l.source),b=await buildArmFirmware(l.source.replace(l.from,l.to));
  for(const x of [a,b]){
    check(x,true);assert.match(x.fullSource,/push \{r4,lr\}/);assert.match(x.fullSource,/hold: pop \{r4,pc\}/);
    assert.match(x.fullSource,/bl stdio_put_string/);
    assert.throws(()=>pico2Uf2(x.elf),/RISC-V/);
  }
  assert.ok(!same(a.elf,b.elf)&&!same(a.firmware,b.firmware));
});
test('physical assembler adapters reject wrong target, model ELF and incompatible entry',async()=>{
  assert.throws(()=>physicalRvAssembly('unknown',rvCases[0].source),/Unknown/);
  assert.throws(()=>physicalArmSource(armCases[0].source.replace('hold: b hold','bx lr')),/hold/);
  assert.throws(()=>physicalRvAssembly('timer',rvCases[3].source.replace('li t4, 64','li t4, 0')),/delay/);
  const arm=await buildArmModel(armCases[0].source);assert.throws(()=>pico2Uf2(arm.elf,{architecture:'arm'}),/outside|startup/);
  const rv=await buildPhysical(physicalRvAssembly('baseline',rvCases[0].source));assert.throws(()=>pico2Uf2(rv.elf,{architecture:'arm'}),/ARM ELF32/);
});
