// Compare every candidate UF2 against official native picotool for the
// identical physical ELF. This does not execute bytes on a connected board.
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {factories,bytes,tool} from '../tests/build-fixture.mjs';
import createTcc from '../site/vendor/compiler/tcc-rv32.mjs';
import createPio from '../site/vendor/pioasm/pioasm.mjs';
import {buildPhysicalC} from '../site/course/build-physical.mjs';
import {lessons} from '../site/course/lessons.mjs';
const native=resolve(process.env.PICO_NATIVE_TOOLS??'.native-tools');
const dir=resolve(process.argv[2]??'firmware-evidence/physical-course');
await mkdir(dir,{recursive:true});
const picotool=join(native,'picotool','picotool');
const executable=process.env.PICOTOOL??picotool;
const read=n=>readFile(new URL('../site/vendor/'+n,import.meta.url));
const tools={...factories,c:createTcc,pio:createPio,objdump:await tool('objdump')};
const assets={...bytes,c:await read('compiler/tcc-rv32.wasm'),objdump:await read('binutils/objdump.wasm'),pio:await read('pioasm/pioasm.wasm'),runtime:await read('pico2/runtime.o'),script:(await read('pico2/runtime.ld')).toString(),extendedRuntime:await read('pico2-extended/runtime.o'),extendedScript:(await read('pico2-extended/runtime.ld')).toString()};
const sha=b=>createHash('sha256').update(b).digest('hex');
const records=[];
for(const l of lessons.filter(x=>x.hardware.profile!=='none'))for(const variant of l.id==='fram-log'?['starter','challenge','read-only']:['starter','challenge']){
  const edited=variant==='challenge',name=l.id+'-'+variant;
  const source=variant==='read-only'?l.source.replace('mode=1','mode=0'):edited&&l.challenge.target!=='pio'?l.source.replace(l.challenge.from,l.challenge.to):l.source;
  const pioSource=edited&&l.challenge.target==='pio'?l.pio.replace(l.challenge.from,l.challenge.to):l.pio;
  const x=await buildPhysicalC({id:l.id,source,assembly:l.assembly,pioSource},tools,assets);
  const elf=join(dir,'candidate.elf'),uf2=join(dir,'candidate.uf2');
  await writeFile(elf,x.elf);
  execFileSync(executable,['uf2','convert',elf,uf2,'--family','0xe48bff5a','--platform','rp2350','--abs-block'],{stdio:'ignore'});
  if(!Buffer.from(x.firmware).equals(await readFile(uf2)))throw Error(name+' native picotool differs');
  if(l.hardware.profile==='concurrency'){
    const objdump=join(native,'bin','riscv32-pico-elf-objdump');
    const disassembly=execFileSync(objdump,['-D',elf],{encoding:'utf8',maxBuffer:16*1024*1024});
    const requireInstruction=(pattern,reason)=>{if(!pattern.test(disassembly))throw Error(name+' '+reason);};
    if(l.id==='machine-timer-irq'){
      requireInstruction(/j\s+[0-9a-f]+ <isr_riscv_machine_timer>/,'SDK vector does not point to physical ISR');
      requireInstruction(/<isr_riscv_machine_timer>:[\s\S]{0,2500}\bmret\b/,'machine handler missing MRET');
    }else{
      requireInstruction(/<physical_core1_entry>:/,'missing real core1 callback');
      requireInstruction(/<multicore_launch_core1>:/,'missing SDK launch');
      requireInstruction(/<physical_fence>:[\s\S]{0,200}\bfence\b/,'missing memory fence');
      if(l.id==='multicore-atomic')requireInstruction(/<increment>:[\s\S]{0,200}\bamoadd\.w\b/,'missing AMOADD.W');
    }
  }
  records.push({name,profile:l.hardware.profile,elf:sha(x.elf),uf2:sha(x.firmware),physical:false});
}
await writeFile(join(dir,'candidate-results.json'),JSON.stringify({physical:false,records},null,2));
console.log('PASS: '+records.length+' candidate UF2 files byte-identical to native picotool (no board execution).');
