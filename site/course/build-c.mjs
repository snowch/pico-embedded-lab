// Actual TinyCC RV32 compile -> relocatable ELF32 -> GNU link -> GNU objdump.
import {script as modelScript} from '../assemble.mjs';
import {assemblePio} from './build-pio.mjs';
export const startup=`.text
.globl _start
_start:
    call main
    # Keep a0 (C return code) observable instead of returning to an OS.
hold:
    j hold

# Freestanding byte helpers requested by the compiler. Preserve return a0.
.globl memset
memset:
    mv a3,a0
1:  beqz a2,2f
    sb a1,0(a3)
    addi a3,a3,1
    addi a2,a2,-1
    j 1b
2:  ret

.globl memcpy
memcpy:
    mv a3,a0
1:  beqz a2,2f
    lbu a4,0(a1)
    sb a4,0(a3)
    addi a1,a1,1
    addi a3,a3,1
    addi a2,a2,-1
    j 1b
2:  ret
`;
export async function buildC({source,assembly='',pioSource=''},factories,bytes){
  const encoder=new TextEncoder();
  if(!source.trim()||encoder.encode(source).length+encoder.encode(assembly).length+encoder.encode(pioSource).length>65536)
    throw Error('Enter between 1 and 65536 bytes of source.');
  let diagnostics='';
  const log=line=>{if(diagnostics.length<16000)diagnostics+=line+'\n';};
  const options={noInitialRun:true,print:log,printErr:log};
  try{
    const pio=pioSource?await assemblePio(pioSource,factories.pio,bytes.pio):null;
    const c=await factories.c({...options,wasmBinary:bytes.c});
    c.FS.writeFile('program.c',(pio?.header??'')+source);
    // This initial profile is freestanding: no host or Pico SDK headers / libc.
    if(c.callMain(['-nostdinc','-c','program.c','-o','program.o']))throw Error('C compilation failed.');
    const object=Uint8Array.from(c.FS.readFile('program.o'));
    const d=new DataView(object.buffer);
    if(d.byteLength<52||d.getUint32(0,true)!==0x464c457f||d.getUint8(4)!==1||
        d.getUint8(5)!==1||d.getUint16(16,true)!==1||d.getUint16(18,true)!==243)
      throw Error('C compiler did not produce RV32 relocatable ELF.');
    const a=await factories.as({...options,wasmBinary:bytes.as});
    a.FS.writeFile('startup.s',startup+'\n'+assembly);
    if(a.callMain(['-march=rv32imac_zicsr','-mabi=ilp32','-mno-relax','startup.s','-o','startup.o']))throw Error('Assembly failed.');
    const l=await factories.ld({...options,wasmBinary:bytes.ld});
    l.FS.writeFile('program.o',object);
    l.FS.writeFile('startup.o',a.FS.readFile('startup.o'));
    l.FS.writeFile('model.ld',modelScript.replace('ENTRY(main)','ENTRY(_start)'));
    if(l.callMain(['-melf32lriscv','--no-relax','--require-defined=main','-T','model.ld','startup.o','program.o','-o','program.elf']))throw Error('Linking failed.');
    const elf=Uint8Array.from(l.FS.readFile('program.elf'));
    if(elf.length>256*1024)throw Error('Linked model ELF exceeds 256 KiB.');
    let inspection='';
    const report=line=>{if(inspection.length<65536)inspection+=line+'\n';};
    const o=await factories.objdump({noInitialRun:true,wasmBinary:bytes.objdump,print:report,printErr:report});
    o.FS.writeFile('program.elf',elf);
    if(o.callMain(['-h','-d','program.elf']))throw Error('Disassembly failed.');
    return {elf,object,inspection,diagnostics,pio};
  }catch(e){throw Error(diagnostics.trim()||String(e.message||e));}
}
