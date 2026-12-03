import {withFinalNewline} from '../shared/tool-source.mjs';
// Use the exact pinned sister-course SDK-link and UF2 packaging functions.
import {buildProgram} from '../vendor/pico2/build.js';
import {pico2Uf2} from '../vendor/pico2/uf2.js';

export async function buildFirmware(source, assets, factories, {inspectionSymbol="main"}={}) {
  if(!["main","lab_main"].includes(inspectionSymbol))throw Error("Unsupported disassembly symbol.");
  const assembledSource=withFinalNewline(source);
  const {elf,object,diagnostics}=await buildProgram(assembledSource,{
    as:assets.as,ld:assets.ld,script:assets.script,target:'pico2',
    objects:{'runtime.o':new Uint8Array(assets.runtime)},retainObject:true
  },factories,'program.s');
  const firmware=pico2Uf2(elf);
  // Actual GNU objdump output for section metadata and main; no fabricated mappings.
  let inspection='';
  const log=line=>{if(inspection.length<65536)inspection+=line+'\n';};
  const objdump=await factories.objdump({noInitialRun:true,wasmBinary:assets.objdump,print:log,printErr:log});
  objdump.FS.writeFile('program.elf',elf);
  let code=objdump.callMain(['-h','--disassemble='+inspectionSymbol,'program.elf']);
  if(code)throw Error('Could not inspect the linked firmware: '+inspection.slice(-1000));
  return {elf:Uint8Array.from(elf),object:Uint8Array.from(object),firmware,diagnostics,inspection,assembledSource};
}
