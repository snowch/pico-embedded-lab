import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {assemble} from '../site/assemble.mjs';
import {RP2350,RAM,SIO} from '../site/rp2350.mjs';
import {demo} from '../site/demo.mjs';
const require=createRequire(import.meta.url);
const root=new URL('../site/vendor/binutils/',import.meta.url);
async function tool(name){
  const context={require,module:{exports:{}},exports:{},process:{...process,exitCode:0},console,__dirname:'/tmp'};
  vm.runInNewContext(await readFile(new URL('riscv64-linux-gnu-'+name+'.js',root),'utf8'),context);
  return context.module.exports;
}
const factories={as:await tool('as'),ld:await tool('ld')};
const bytes={as:await readFile(new URL('as-new.wasm',root)),ld:await readFile(new URL('ld-new.wasm',root))};
const build=async source=>new RP2350((await assemble(source,factories,bytes)).elf);
test('real GNU ELF32 executes SIO writes and lights LED',async()=>{
  const m=await build(demo);assert.equal(m.led,false);m.run(20);assert.equal(m.led,true);
  assert.deepEqual(m.trace.map(x=>x.address),[SIO+0x38,SIO+0x18]);
  assert.equal(m.out,1<<25);assert.equal(m.reg[0],0);
});
test('changed student source clears instead of sets output',async()=>{
  const m=await build(demo.replace('0x18(t0)','0x20(t0)'));m.run(20);assert.equal(m.led,false);
  assert.equal(m.trace.at(-1).address,SIO+0x20);
});
test('branch, stack, arithmetic, load/store and calls execute',async()=>{
  const m=await build(`.text
.globl main
main:
  li a0, 5
  call count
hold: j hold
count:
  addi sp,sp,-16
  sw ra,12(sp)
  li t0,0
again:
  addi t0,t0,1
  blt t0,a0,again
  slli t0,t0,2
  sw t0,0(sp)
  lw a1,0(sp)
  lw ra,12(sp)
  addi sp,sp,16
  ret
`);
  const sp=m.reg[2];m.run(50);assert.equal(m.reg[11],20);assert.equal(m.reg[2],sp);
});
test('SIO aliases preserve bits; input and output enable separate',async()=>{
  const m=await build(demo);m.setInput(3,true);
  assert.equal(m.memory(SIO+4,4),8);m.memory(SIO+0x18,4,true,1<<25);assert.equal(m.led,false);
  m.memory(SIO+0x38,4,true,1<<25);assert.equal(m.led,true);
  m.memory(SIO+0x28,4,true,1<<25);assert.equal(m.led,false);
  m.memory(SIO+0x40,4,true,1<<25);assert.equal(m.oe,0);
});
test('refuse invalid assembly, unsupported MMIO, misaligned reads and non-ELF',async()=>{
  await assert.rejects(()=>build('this is not assembly'));
  const m=await build(demo);
  assert.throws(()=>m.memory(0x40000000,4),/Unimplemented/);
  assert.throws(()=>m.memory(RAM+1,4),/Misaligned/);
  assert.throws(()=>new RP2350(new Uint8Array(16)),/ELF32/);
});
