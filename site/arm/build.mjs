import {withFinalNewline} from '../shared/tool-source.mjs';
import {script} from '../assemble.mjs';
export async function buildArm(source,factories,bytes){
  if(!source.trim()||new TextEncoder().encode(source).length>65536)throw Error('Enter between 1 and 65536 bytes of assembly.');
  let diagnostics='';
  const log=line=>{if(diagnostics.length<16000)diagnostics+=line+'\n';};
  const opts={noInitialRun:true,print:log,printErr:log};
  try{
    const a=await factories.as({...opts,wasmBinary:bytes.as});
    const assembledSource=withFinalNewline(source);
    a.FS.writeFile('program.s',assembledSource);
    if(a.callMain(['-mcpu=cortex-m33','-mthumb','program.s','-o','program.o']))throw Error('Assembly failed');
    const l=await factories.ld({...opts,wasmBinary:bytes.ld});
    l.FS.writeFile('program.o',a.FS.readFile('program.o'));l.FS.writeFile('model.ld',script);
    if(l.callMain(['-marmelf','--require-defined=main','-T','model.ld','program.o','-o','program.elf']))throw Error('Linking failed');
    const elf=Uint8Array.from(l.FS.readFile('program.elf'));
    let inspection='';
    const dump=line=>{if(inspection.length<32000)inspection+=line+'\n';};
    const d=await factories.objdump({noInitialRun:true,print:dump,printErr:log,wasmBinary:bytes.objdump});
    d.FS.writeFile('program.elf',elf);
    if(d.callMain(['-h','-d','program.elf']))throw Error('Disassembly failed');
    return {elf,inspection,diagnostics,assembledSource};
  }catch(e){throw Error(diagnostics.trim()||String(e.message||e));}
}
