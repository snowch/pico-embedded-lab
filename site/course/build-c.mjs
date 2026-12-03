import {withFinalNewline} from '../shared/tool-source.mjs';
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
export const modelLinker=modelScript.replace('ENTRY(main)','ENTRY(_start)');
export const startupFor=id=>id==='boot-first'?'':id==='boot-stack'?startup.replace('_start:\n','_start:\n    # Explicitly establish the model stack (top of 520 KiB SRAM).\n    lui sp, 0x20082\n'):startup;
export async function buildC({id,source,assembly='',pioSource=''},factories,bytes){
  const encoder=new TextEncoder();
  if(!source.trim()||encoder.encode(source).length+encoder.encode(assembly).length+encoder.encode(pioSource).length>65536)
    throw Error('Enter between 1 and 65536 bytes of source.');
  let diagnostics='';
  const log=line=>{if(diagnostics.length<16000)diagnostics+=line+'\n';};
  const options={noInitialRun:true,print:log,printErr:log};
  try{
    const pureAssembly=id==='boot-first';
    if(pureAssembly&&(assembly||pioSource))throw Error('The first-instruction lab uses only its assembly editor.');
    const pio=pioSource?await assemblePio(pioSource,factories.pio,bytes.pio):null;
    if(pio?.diagnostics)diagnostics+=pio.diagnostics;
    let object;
    if(!pureAssembly){
      const c=await factories.c({...options,wasmBinary:bytes.c});
      c.FS.writeFile('program.c',(pio?.header??'')+source);
      if(c.callMain(['-nostdinc','-c','program.c','-o','program.o']))throw Error('C compilation failed.');
      object=Uint8Array.from(c.FS.readFile('program.o'));
      const d=new DataView(object.buffer);
      if(d.byteLength<52||d.getUint32(0,true)!==0x464c457f||d.getUint8(4)!==1||
          d.getUint8(5)!==1||d.getUint16(16,true)!==1||d.getUint16(18,true)!==243)
        throw Error('C compiler did not produce RV32 relocatable ELF.');
    }
    const a=await factories.as({...options,wasmBinary:bytes.as});
    const assembledSource=withFinalNewline(pureAssembly?source:startupFor(id)+'\n'+assembly);
    a.FS.writeFile('startup.s',assembledSource);
    if(a.callMain(['-march=rv32imac_zicsr','-mabi=ilp32','-mno-relax','startup.s','-o','startup.o']))throw Error('Assembly failed.');
    const assembled=Uint8Array.from(a.FS.readFile('startup.o'));
    const l=await factories.ld({...options,wasmBinary:bytes.ld});
    l.FS.writeFile('startup.o',assembled);
    l.FS.writeFile('model.ld',modelLinker);
    if(!pureAssembly)l.FS.writeFile('program.o',object);
    const inputs=pureAssembly?['startup.o']:['--require-defined=main','startup.o','program.o'];
    if(l.callMain(['-melf32lriscv','--no-relax','--require-defined=_start','-T','model.ld',...inputs,'-o','program.elf']))throw Error('Linking failed.');
    if(pureAssembly)object=assembled;
    const elf=Uint8Array.from(l.FS.readFile('program.elf'));
    if(elf.length>256*1024)throw Error('Linked model ELF exceeds 256 KiB.');
    let inspection='';
    const report=line=>{if(inspection.length<65536)inspection+=line+'\n';};
    const o=await factories.objdump({noInitialRun:true,wasmBinary:bytes.objdump,print:report,printErr:report});
    o.FS.writeFile('program.elf',elf);
    if(o.callMain(['-h','-d','program.elf']))throw Error('Disassembly failed.');
    return {elf,object,assemblyObject:pureAssembly?null:assembled,inspection,diagnostics,pio,linkerScript:modelLinker,assembledSource,startupSource:pureAssembly?'':assembledSource};
  }catch(e){throw Error(diagnostics.trim()||String(e.message||e));}
}
