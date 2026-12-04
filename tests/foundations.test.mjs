import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lessons,modules,observe} from '../site/course/lessons.mjs';
import {buildCourse} from './c-fixture.mjs';
import {elfFacts,uf2Facts,wordImage} from '../site/course/foundation-info.mjs';
import {physicalBootFirst} from '../site/course/lessons/foundations.mjs';
import {referenceFor,referenceValues} from '../site/course/reference-design.mjs';
import {snapshot} from '../site/course/run-worker.mjs';
const by=id=>lessons.find(l=>l.id===id);
async function build(id,change=s=>s){
  const l=by(id);return buildCourse(change(l.source),l.assembly,l.pio,{...l.machine,inspectWords:referenceFor(id).words??[]},id);
}
test('module zero, preserved IDs and foundational prerequisite sequence',()=>{
  assert.equal(modules[0],'Boot and startup');
  assert.deepEqual(lessons.slice(0,9).map(l=>l.id),['boot-first','boot-stack','c-return','sections-layout','memory-layout','uf2-transfer','abi-mixed','compare-loop','compare-memory']);
  assert.equal(lessons.find(l=>l.module===2).id,'led-c');
  assert.ok(lessons.slice(0,10).every(l=>l.hardware.profile==='shared'&&l.hardware.parts.length===3));
});
test('assembly-only first instruction executes at true model ELF entry; edited instruction changes actual register',async()=>{
  for(const [src,value] of [[s=>s,7],[s=>s.replace('zero, 7','zero, 9'),9]]){
    const {machine:m,object,elf,inspection,assemblyObject}=await build('boot-first',src);
    assert.equal(m.pc,elfFacts(elf).entry);assert.equal(m.pc,0x20000000);
    assert.equal(m.reg[2],0);assert.equal(m.steps,0);assert.equal(m.first,null);
    assert.equal(new DataView(object.buffer).getUint16(16,true),1);
    assert.equal(assemblyObject,null);assert.match(inspection,/<_start>:/);
    m.step();assert.equal(m.first.pc,0x20000000);assert.equal(m.first.word,(value<<20)|0x513);assert.equal(m.first.a0,value);
    assert.equal(m.pc,0x20000004);m.run(20);assert.equal(m.reg[10],value+5);assert.equal(m.pc,m.holdAddress);
  }
  assert.match(physicalBootFirst(by('boot-first').source),/boot_first:[\s\S]*addi a0, zero, 7[\s\S]*ret/);
  assert.throws(()=>physicalBootFirst(by('boot-first').source.replace('j hold','nop')),/Keep the model/);
});
test('startup really sets sp, calls C main, and reserves stack storage; no prepared sp for this lab',async()=>{
  const {machine:m,startupSource}=await build('boot-stack');
  assert.equal(m.reg[2],0);assert.match(startupSource,/lui sp, 0x20082/);assert.match(startupSource,/call main/);
  m.step();assert.equal(m.reg[2],0x20082000);assert.equal(m.first.sp,m.reg[2]);
  m.run(200);assert.ok(m.minSp<0x20082000&&m.minSp>=0x20000000);assert.equal(m.reg[2],0x20082000);
  assert.equal(m.reg[10],24);assert.equal(m.pc,m.holdAddress);assert.equal(m.reg[1],m.holdAddress);
});
test('actual model C and assembly objects, ELF sections and entry memory demonstrate source-to-silicon',async()=>{
  const c=await build('c-return');assert.ok(c.assemblyObject);assert.match(c.inspection,/<add_asm>:/);
  c.machine.run(2000);assert.equal(c.machine.readInspectedWords().assembly_sum.value,42);
  const {machine:m,elf,linkerScript}=await build('sections-layout');
  const f=elfFacts(elf);
  for(const name of ['.text','.rodata','.data','.bss'])assert.ok(f.sections.some(x=>x.name===name&&x.address>=0x20000000&&x.address<0x20082000),name);
  assert.ok(f.sections.some(x=>x.name==='.bss'&&x.type==='NOBITS'));
  assert.ok(f.loads.some(x=>x.memoryBytes>x.fileBytes));
  for(const name of ['.text','.rodata','.data']){const sec=f.sections.find(x=>x.name===name);assert.equal(sec.lma,sec.address,name);}
  assert.equal(f.sections.find(x=>x.name==='.bss').lma,null);
  const initialized=wordImage(elf,f,'initialized'),zeroed=wordImage(elf,f,'zeroed');
  assert.equal(initialized.value,12);assert.equal(initialized.vma,initialized.lma);
  assert.equal(zeroed.lma,null);assert.equal(zeroed.value,null);assert.equal(zeroed.type,'NOBITS');
  assert.equal(wordImage(elf,f,'missing'),null);
assert.match(linkerScript,/ORIGIN = 0x20000000/);
  assert.equal(m.entryWords.zeroed.value,0);m.run(2000);assert.equal(m.readInspectedWords().zeroed.value,9);
  const memory=await build('memory-layout');assert.equal(memory.machine.entryWords.initialized.value,12);assert.equal(memory.machine.entryWords.zeroed.value,0);
  memory.machine.run(2000);assert.equal(memory.machine.entryWords.zeroed.value,0);assert.equal(memory.machine.readInspectedWords().zeroed.value,5);
  assert.ok(referenceValues(referenceFor('memory-layout'),snapshot(memory.machine)).some(x=>x.label==='BSS word before execution'&&x.value.startsWith('0 @')));
});
