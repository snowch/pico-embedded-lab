import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs';
import vm from 'node:vm';
import {buildArm} from '../site/arm/build.mjs';
import {ArmMachine} from '../site/arm/machine.mjs';
import {armLessons,observeArm} from '../site/arm/lessons.mjs';
import {BoardMachine} from '../site/board-machine.mjs';
const req=createRequire(import.meta.url),factories={},bytes={};
for(const [key,name] of [['as','as-new'],['ld','ld-new'],['objdump','objdump']]){
  const context={require:req,module:{exports:{}},exports:{},process:{...process,exitCode:0,exit(code){throw Error('Tool exited '+code)}},console,__dirname:'/tmp'};
  vm.runInNewContext(fs.readFileSync(new URL('../tools/arm-assets/'+name+'.cjs',import.meta.url),'utf8'),context);factories[key]=context.module.exports;
  bytes[key]=fs.readFileSync(new URL('../site/vendor/arm/'+name+'.wasm',import.meta.url));
}
const build=s=>buildArm(s,factories,bytes);
for(const l of armLessons)test('GNU ARM WASM / Cortex-M33 '+l.id+' starter and challenge',async()=>{
  for(const [s,expected] of [[l.source,l.expect],[l.source.replace(l.challenge.from,l.challenge.to),l.challenge.expect]]){
    const {elf,inspection}=await build(s);assert.match(inspection,/elf32-littlearm/);assert.match(inspection,/<main>:/);
    const m=new ArmMachine(elf);m.run(200);
    for(const [k,v] of Object.entries(expected))assert.equal(observeArm(m)[k],v,k);
    assert.equal(m.bus.access(m.pc,2),0xe7fe);
    assert.throws(()=>new BoardMachine(elf),/RISC-V ELF32/);
  }
});
test('ARM unsupported privileged instruction and bad assembly fail explicitly',async()=>{
  const s=armLessons[0].source.replace('movs r0,#21','svc #0');
  const {elf}=await build(s);const m=new ArmMachine(elf);assert.throws(()=>m.step(),/Unsupported Thumb encoding/);
  await assert.rejects(build('not an instruction'),/Error|error/i);
});
