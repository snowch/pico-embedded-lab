import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPhysical,program} from './firmware-fixture.mjs';
import {build} from './build-fixture.mjs';
import {pico2Uf2} from '../site/vendor/pico2/uf2.js';
import {RP2350} from '../site/rp2350.mjs';
import {demo} from '../site/demo.mjs';

const view=bytes=>new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
function decodeUf2(bytes){
  assert.equal(bytes.length%512,0);assert.ok(bytes.length>=1024);
  const d=view(bytes),pages=new Map();
  let absolute=0;
  for(let off=0;off<bytes.length;off+=512){
    const u=i=>d.getUint32(off+i,true);
    assert.deepEqual([u(0),u(4),u(508)],[0x0a324655,0x9e5d5157,0x0ab16f30]);
    assert.equal(u(16),256);
    if(u(28)===0xe48bff57){
      assert.equal(off,0);assert.equal(u(8),0xa000);assert.equal(u(12),0x10ffff00);
      assert.equal(u(288),0x9957e304);absolute++;
    }else{
      assert.equal(u(28),0xe48bff5a);assert.equal(u(8),0x2000);
      assert.equal(u(20),off/512-1);assert.equal(u(24),bytes.length/512-1);
      assert.equal(u(12)%256,0);assert.ok(u(12)>=0x10000000&&u(12)<0x10400000);
      assert.ok(!pages.has(u(12)));pages.set(u(12),bytes.subarray(off+32,off+288));
    }
  }
  assert.equal(absolute,1);return pages;
}
function checkPayload(elf,firmware){
  const d=view(elf),u=i=>d.getUint32(i,true),h=i=>d.getUint16(i,true);
  assert.equal(u(0),0x464c457f);assert.equal(h(16),2);assert.equal(h(18),243);
  assert.equal(elf[4],1);assert.ok(u(24)>=0x10000000&&u(24)<0x10400000);
  const pages=decodeUf2(firmware);
  assert.ok(pages.has(0x10000000));
  const expected=new Map();
  let end=0;
  for(let i=0;i<h(44);i++){
    const p=u(28)+i*h(42);
    if(u(p)!==1||!u(p+16))continue;
    const offset=u(p+4),physical=u(p+12),size=u(p+16);
    end=Math.max(end,physical+size);
    for(let j=0;j<size;j++)expected.set(physical+j,elf[offset+j]);
  }
  // Every load byte must equal the ELF, including initialized RAM's flash load image.
  for(const [address,value] of expected){
    const page=pages.get(address&~255);assert.ok(page);
    assert.equal(page[address&255],value);
  }
  // Every remaining byte in the touched flash pages is zero padding.
  for(const [address,page] of pages)for(let i=0;i<256;i++)
    assert.equal(page[i],expected.get(address+i)??0);
  assert.ok(end>0x10000000);return pages;
}
test('real WASM physical SDK assembly, native-layout ELF, object and GNU objdump',async()=>{
  const b=await buildPhysical(program);
  const d=view(b.object);assert.equal(d.getUint16(16,true),1);assert.equal(d.getUint16(18,true),243);
  assert.match(b.inspection,/file format elf32-littleriscv/);
  assert.match(b.inspection,/Disassembly of section .text/);
  assert.match(b.inspection,/<main>:/);
  assert.match(b.inspection,/gpio_init/);
  assert.match(b.inspection,/sleep_ms/);
  checkPayload(b.elf,b.firmware);
  assert.throws(()=>new RP2350(b.elf),/flags|SRAM/);
});
test('edited source produces changed machine bytes and emitted UF2',async()=>{
  const a=await buildPhysical(program),b=await buildPhysical(program.replace('li a0, 500','li a0, 250'));
  assert.notDeepEqual(a.object,b.object);assert.notDeepEqual(a.elf,b.elf);assert.notDeepEqual(a.firmware,b.firmware);
  assert.match(b.inspection,/250/);checkPayload(b.elf,b.firmware);
});
test('malformed source and missing main fail; never package model-only ELF',async()=>{
  await assert.rejects(()=>buildPhysical('not an instruction'));
  await assert.rejects(()=>buildPhysical('.text\n.globl other\nother: nop'));
  // Build a true model ELF using the same GNU machinery, not a fabricated file.
  const {assemble}=await import('../site/assemble.mjs');
  const {factories,bytes}=await import('./build-fixture.mjs');
  const {elf}=await assemble(demo,factories,bytes);
  assert.throws(()=>pico2Uf2(elf),/outside|startup/);
});
