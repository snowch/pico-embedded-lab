import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {BoardMachine} from '../site/board-machine.mjs';
import {build} from './build-fixture.mjs';
import {buildCourse} from './c-fixture.mjs';
import {findElfSymbol} from '../site/elf.mjs';
import {lessons,observe,matches} from '../site/course/lessons.mjs';
import {physicalExceptionAssembly} from '../site/course/lessons/machine-exception.mjs';
import {displayReferenceValues,referenceFor} from '../site/course/reference-design.mjs';
import {snapshot} from '../site/course/run-worker.mjs';
const l=lessons.find(x=>x.id==='machine-ecall');
const regs=await readFile(new URL('../.reference-sdk/src/rp2350/hardware_regs/include/hardware/regs/rvcsr.h',import.meta.url),'utf8');
const macro=name=>{
  const m=regs.match(new RegExp('^#define\\s+RVCSR_'+name+'\\s+_u\\((0x[0-9a-f]+)\\)','mi'));
  assert.ok(m,name);return Number(m[1]);
};
const buildLesson=source=>buildCourse(source,l.assembly,'',l.machine,l.id);

test('reference CSR numbers, reset/status masks and M-mode ECALL cause match pinned SDK',async()=>{
  const {machine:m}=await buildLesson(l.source);
  for(const [name,n] of Object.entries({MSTATUS:0x300,MIE:0x304,MTVEC:0x305,MEPC:0x341,MCAUSE:0x342,MIP:0x344}))
    assert.equal(macro(name+'_OFFSET'),n,name);
  assert.equal(m.cpu.csrs[0x300],macro('MSTATUS_RESET'));
  assert.equal(macro('MSTATUS_MPP_BITS'),0x1800);assert.equal(macro('MSTATUS_MPIE_BITS'),0x80);assert.equal(macro('MSTATUS_MIE_BITS'),8);
  assert.equal(macro('MIE_MTIE_BITS'),128);assert.equal(macro('MIP_MTIP_BITS'),128);
  assert.equal(macro('MTVEC_MODE_VALUE_DIRECT'),0);assert.equal(macro('MTVEC_MODE_VALUE_VECTORED'),1);
  assert.equal(macro('MCAUSE_INTERRUPT_BITS'),0x80000000);assert.equal(macro('MCAUSE_CODE_VALUE_M_ECALL'),11);
});
for(const enable of [0,1])test('compiled synchronous ECALL with prior MIE '+enable+' enters exact vector and MRET resumes actual next PC',async()=>{
  const {machine:m,elf}=await buildLesson(l.source.replace('enable=0','enable='+enable));
  const ecall=findElfSymbol(elf,'lab_ecall'),resume=findElfSymbol(elf,'lab_resume'),handler=findElfSymbol(elf,'lab_exception_handler');
  assert.equal(resume,ecall+4);assert.equal(m.memory(ecall,4),0x73);
  while(m.pc!==ecall&&m.steps<500)m.step();
  assert.equal(m.pc,ecall);assert.equal(m.cpu.csrs[0x300]&8,enable?8:0);
  const entry=m.step();assert.equal(entry.word,0x73);assert.equal(m.pc,handler);
  assert.equal(m.traps.length,1);const t=m.traps[0];
  assert.equal(t.cause,11);assert.equal(t.pc,ecall);assert.equal(t.mepc,ecall);assert.equal(t.vector,handler);
  assert.equal(t.mstatusBefore&8,enable?8:0);assert.equal(t.mstatusEntry&0x1888,enable?0x1880:0x1800);
  assert.equal(m.cpu.csrs[0x342],11);assert.equal(m.cpu.csrs[0x341],ecall);
  while(m.memory(m.pc,4)!==0x30200073&&m.steps<900)m.step();
  assert.equal(m.memory(m.pc,4),0x30200073);
  assert.equal(m.cpu.csrs[0x341],resume);m.step();assert.equal(m.pc,resume);
  assert.equal(m.cpu.csrs[0x300]&0x1888,enable?0x88:0x80);assert.equal(m.cpu.labTrapActive,false);
  m.run(l.budget);
  assert.equal(m.pc,m.holdAddress);assert.ok(matches(observe(m),enable?l.challenge.expect:l.expect));
  assert.deepEqual(m.readInspectedWords().exception_state.values,[1,11,ecall,enable?0x1880:0x1800,resume,resume,enable?8:0,enable?0x88:0x80,1,1]);
  assert.equal(m.cpu.csrs[0x300]&8,0); // caller's MIE restored by routine
});
test('invalid C selection performs no ECALL; no unobserved fields displayed',async()=>{
  const {machine:m}=await buildLesson(l.source.replace('enable=0','enable=2'));m.run(l.budget);
  assert.equal(m.pc,m.holdAddress);assert.equal(m.reg[10],0xffffffff);assert.equal(m.traps.length,0);
  assert.deepEqual(m.readInspectedWords().exception_state.values,Array(10).fill(0));
  assert.equal(observe(m).exceptionMepc,undefined);
  assert.equal(displayReferenceValues(referenceFor(l.id),snapshot(m)).find(x=>x.label==='Saved ECALL PC').value,'—');
});
const profile=opts=>class extends BoardMachine{constructor(elf){super(elf,opts);}};
const assemble=(body,opts)=>build('.text\n.option arch,+zicsr\n.option norvc\n.globl main\nmain:\n'+body+'\n',profile(opts));
test('isolated exception profile rejects unsupported instructions, CSR writes, vector, return and nested trap',async()=>{
  for(const [body,opts,re] of [
    ['ecall',{},/Unsupported or illegal instruction/],
    ['ecall',{machineTimer:true},/Unsupported or illegal instruction/],
    ['ecall',{machineTrap:true},/Unsupported trap vector/],
    ['mret',{machineTrap:true},/without active trap/],
    ['ebreak',{machineTrap:true},/Unsupported or illegal instruction/],
    ['csrr a0,mie',{machineTrap:true},/Unsupported or illegal instruction/],
    ['csrw mstatus,zero',{machineTrap:true},/Unsupported machine ECALL CSR write/],
    ['csrw mtvec,zero',{machineTrap:true},/Unsupported machine ECALL CSR write/],
    ['la t0,handler\nori t0,t0,1\ncsrw mtvec,t0\nhandler: ecall',{machineTrap:true},/Unsupported machine ECALL CSR write/],
    ['la t0,handler\ncsrw mtvec,t0\necall\nhandler: ecall',{machineTrap:true},/Nested machine ECALL/]
  ]){
    const m=await assemble(body,opts);assert.throws(()=>m.run(100),re,body);
  }
  await assert.rejects(()=>assemble('nop',{machineTrap:true,machineTimer:true}),/isolated single-core/);
});
test('asynchronous timer requires BOTH MTIE and MIE, saves next interrupted PC and MRET does not skip it',async()=>{
  const m=await assemble(`
    la t0,handler
    csrw mtvec,t0
    li t0,0xd0000000
    sw zero,0x1b8(t0)
    sw zero,0x1bc(t0)  # comparator immediately pending
    li t1,128
    csrs mie,t1        # MTIE=1, MIE=0
    addi s0,s0,1
    csrc mie,t1        # MTIE=0
    csrsi mstatus,8    # MIE=1
    addi s1,s1,1
    csrs mie,t1        # both enabled; interrupt before following instruction
    addi s2,s2,1
hold: j hold
.align 2
handler:
    li t0,0xd0000000
    li t1,-1
    sw t1,0x1bc(t0)
    sw t1,0x1b8(t0)
    mret
`,{machineTimer:true});
  while(m.reg[8]!==1&&m.steps<100)m.step();
  assert.equal(m.reg[8],1);assert.equal(m.traps.length,0);assert.equal(m.cpu.csrs[0x300]&8,0);
  while(m.reg[9]!==1&&m.steps<100)m.step();
  assert.equal(m.reg[9],1);assert.equal(m.traps.length,0);assert.equal(m.cpu.csrs[0x304]&128,0);
  m.step();const interrupted=m.pc;assert.equal(m.reg[18],0);
  m.step();assert.equal(m.traps.length,1);
  const t=m.traps[0];assert.equal(t.cause,0x80000007);assert.equal(t.pc,interrupted);assert.equal(t.mepc,interrupted);
  assert.equal(t.mstatusEntry&0x1888,0x1880);
  while(m.memory(m.pc,4)!==0x30200073&&m.steps<200)m.step();
  m.step();assert.equal(m.pc,interrupted);assert.equal(m.cpu.csrs[0x300]&8,8);
  m.step();assert.equal(m.reg[18],1);m.run(50);assert.equal(m.traps.length,1);
});
test('physical companion preserves shared ECALL/handler body, SDK slot and final-newline normalization only',()=>{
  const p=physicalExceptionAssembly(l.assembly);
  assert.match(p,/\.section \.time_critical\.machine_exception/);
  assert.match(p,/isr_riscv_machine_exception:/);assert.match(p,/lab_ecall:\n    ecall/);
  assert.match(p,/csrw mepc,t0/);assert.match(p,/mret/);assert.doesNotMatch(p,/csrw mtvec/);
  assert.equal(p,physicalExceptionAssembly(l.assembly.trimEnd()));
  assert.throws(()=>physicalExceptionAssembly(l.assembly.replace('addi t0,t0,4','addi t0,t0,8')),/original bounded assembly/);
});
