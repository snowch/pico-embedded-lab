import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {build} from './build-fixture.mjs';
import {BoardMachine} from '../site/board-machine.mjs';
import {RP2350} from '../site/rp2350.mjs';

const root = fileURLToPath(new URL('../.reference-tests/', import.meta.url));
const shim = fileURLToPath(new URL('./', import.meta.url));
// Exclusions: fence_i (Zifencei) and ma_data (misaligned-load semantics).
const cases = ('simple add addi and andi auipc beq bge bgeu blt bltu bne jal jalr ' +
  'lb lbu lh lhu lw ld_st lui or ori sb sh sw st_ld sll slli slt slti sltiu sltu sra srai srl srli sub xor xori').split(' ');
for (const [backend,Machine] of [["baseline",undefined],["Hazard3 adapter",BoardMachine]]) for (const name of cases) {
  test(backend+' upstream rv32ui: ' + name, async () => {
    const source = execFileSync('cpp', ['-P','-D__riscv_xlen=32','-I'+shim,
      '-I'+root+'isa/macros/scalar',root+'isa/rv32ui/'+name+'.S'], {encoding:'utf8'});
    const m = await build(source,Machine);
    while (m.reg[31] === 0 && m.steps < 100000) m.step();
    assert.equal(m.reg[31], 1, 'self-check failed or timed out; testnum='+m.reg[3]+' steps='+m.steps);
  });
}

// The extension profile uses genuinely assembled RV32IMAC machine code.
for(const [suite,names] of Object.entries({
  rv32um:'div divu mul mulh mulhsu mulhu rem remu',
  rv32ua:'amoadd_w amoand_w amomax_w amomaxu_w amomin_w amominu_w amoor_w amoswap_w amoxor_w lrsc',
  rv32uc:'rvc'
}))for(const name of names.split(' ')){
  test('Hazard3 extended '+suite+': '+name, async()=>{
    const source=execFileSync('cpp',['-P','-D__riscv_xlen=32','-I'+shim,
      '-I'+root+'isa/macros/scalar',root+'isa/'+suite+'/'+name+'.S'],{encoding:'utf8'});
    const m=await build(source,BoardMachine,{isa:'rv32imac'});
    while(m.reg[31]===0&&m.steps<100000)m.step();
    assert.equal(m.reg[31],1,'self-check failed or timed out; testnum='+m.reg[3]+' steps='+m.steps);
  });
}

// Entry-harness address zero is not mapped, but it is a legal *target*.
// The control transfer must retire before the next fetch diagnoses address zero.
for(const [backend,Machine] of [['baseline',undefined],['Hazard3 adapter',BoardMachine]]){
  for(const [name,program,n,link,expected] of [
    ['ordinary entry RET','ret',1,1,0],
    ['zero JALR with link','jalr t0,0(ra)',1,5,0x20000004],
    ['JALR source/destination alias and odd address','jalr ra,1(ra)',1,1,0x20000004],
    ['taken branch selects zero jump','beq zero,zero,target\naddi a0,zero,99\ntarget: jalr t0,0(zero)',2,5,0x2000000c],
    ['not-taken branch falls through to zero jump','bne zero,zero,wrong\njalr t0,0(zero)\nwrong: addi a0,zero,99',2,5,0x20000008]
  ])test(backend+' '+name+' retires before unmapped fetch',async()=>{
    const m=await build('.text\n.globl main\nmain:\n'+program+'\naddi a0,zero,77\n',Machine);
    m.run(n);
    assert.equal(m.pc,0);assert.equal(m.steps,n);assert.equal(m.reg[link],expected);assert.equal(m.reg[10],0);assert.equal(m.reg[0],0);
    assert.throws(()=>m.step(),/Invalid instruction fetch 0x00000000/);
    assert.equal(m.pc,0);assert.equal(m.steps,n);assert.equal(m.reg[link],expected);assert.equal(m.reg[10],0);
  });
}
// Immediate branch/JAL cannot reach zero from this harness's SRAM window.
// Decode genuinely assembled instructions at a test-only PC=4 in both cores;
// the production fetch policy remains unchanged and still rejects that target.
for(const [backend,Machine] of [['baseline',RP2350],['Hazard3 adapter',BoardMachine]])for(const [name,op,link,target] of [
  ['taken BEQ','beq zero,zero,before',0,0],
  ['untaken BNE','bne zero,zero,before',0,8],
  ['JAL link','jal t0,before',5,0]
])test(backend+' decoded '+name+' at low test PC',async()=>{
  const m=await build('.text\nbefore: nop\n.globl main\nmain: '+op+'\naddi a0,zero,77',Machine);
  const entry=m.pc,word=m.memory(entry,4);
  if(m.cpu){
    // The upstream optional JAL trace-marker probe reads at the link address.
    // Supply the assembled following halfword at the test-only relocation.
    const read=m.cpu.chip.readUint16;
    m.cpu.chip.readUint16=a=>a===8?m.memory(entry+4,2):read(a);
    try{m.cpu.PC=4;m.cpu.step(word);}finally{m.cpu.chip.readUint16=read;}
  }else{m.pc=4;m.executeWord(word);}
  const steps=m.steps;
  assert.equal(m.pc,target);assert.equal(m.reg[link],link?8:0);assert.equal(m.reg[10],0);
  assert.throws(()=>m.step(),new RegExp('Invalid instruction fetch 0x0000000'+target));
  assert.equal(m.steps,steps);assert.equal(m.reg[10],0);
});
for(const [op,link] of [['c.jr ra',0],['c.jalr t0',1]])test('Hazard3 compressed '+op+' transfers to zero',async()=>{
  const m=await build('.text\n.globl main\nmain: '+op+'\naddi a0,zero,77',BoardMachine,{isa:'rv32imac'});
  m.step();assert.equal(m.pc,0);assert.equal(m.reg[1],link?0x20000002:0);assert.equal(m.reg[10],0);
  assert.throws(()=>m.step(),/Invalid instruction fetch 0x00000000/);assert.equal(m.steps,1);
});

test('Hazard3 machine-mode return to zero is not sequential fallthrough',async()=>{
  const elf=await build('.text\n.option arch,+zicsr\n.globl main\nmain:\ncsrw mepc,zero\nmret\naddi a0,zero,77',class extends BoardMachine{
    constructor(elf){super(elf,{machineTimer:true});}
  });
  elf.run(2);assert.equal(elf.pc,0);assert.equal(elf.steps,2);assert.equal(elf.reg[10],0);
  assert.throws(()=>elf.step(),/Invalid instruction fetch 0x00000000/);assert.equal(elf.steps,2);
});
