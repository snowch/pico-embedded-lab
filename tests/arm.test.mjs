import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildArmModel as build} from './arm-fixture.mjs';
import {ArmMachine} from '../site/arm/machine.mjs';
import {armLessons,observeArm} from '../site/arm/lessons.mjs';
import {BoardMachine} from '../site/board-machine.mjs';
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
