import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {build} from './build-fixture.mjs';
import {BoardMachine} from '../site/board-machine.mjs';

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
