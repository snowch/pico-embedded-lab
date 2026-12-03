import {lessons} from '../site/course/lessons.mjs';
import {armLessons} from '../site/arm/lessons.mjs';
import {rvCases} from '../tests/assembly-physical-cases.mjs';
import {buildC} from '../site/course/build-c.mjs';
import {buildPhysicalC} from '../site/course/build-physical.mjs';
import {assemble} from '../site/assemble.mjs';
import {buildArmModel,buildArmFirmware} from '../tests/arm-fixture.mjs';
import {buildPhysical,program} from '../tests/firmware-fixture.mjs';
import {physicalRvAssembly} from '../site/firmware/assembly-profiles.mjs';
import {factories,bytes,tool} from '../tests/build-fixture.mjs';
import createTcc from '../site/vendor/compiler/tcc-rv32.mjs';
import createPio from '../site/vendor/pioasm/pioasm.mjs';
import {readFile,writeFile} from 'node:fs/promises';
const read=n=>readFile(new URL('../site/vendor/'+n,import.meta.url)),tools={...factories,c:createTcc,pio:createPio,objdump:await tool('objdump')};
const assets={...bytes,c:await read('compiler/tcc-rv32.wasm'),objdump:await read('binutils/objdump.wasm'),pio:await read('pioasm/pioasm.wasm'),runtime:await read('pico2/runtime.o'),script:(await read('pico2/runtime.ld')).toString(),extendedRuntime:await read('pico2-extended/runtime.o'),extendedScript:(await read('pico2-extended/runtime.ld')).toString()};
const records=[];
async function add(id,variant,target,f){try{const data=await f();records.push({id,variant,target,diagnostics:data.diagnostics??''});if(data.diagnostics?.trim())console.log(id,variant,target,JSON.stringify(data.diagnostics));}catch(e){records.push({id,variant,target,error:e.message});console.log('ERROR',id,variant,target,e.message)}}
for(const l of lessons)for(const edited of [false,true]){
 const variant=edited?'edited':'starter',source=edited&&l.challenge.target!=='pio'?l.source.replace(l.challenge.from,l.challenge.to):l.source,pioSource=edited&&l.challenge.target==='pio'?l.pio.replace(l.challenge.from,l.challenge.to):l.pio,args={id:l.id,source,assembly:l.assembly,pioSource};
 await add(l.id,variant,'model',()=>buildC(args,tools,assets));await add(l.id,variant,'physical',()=>buildPhysicalC(args,tools,assets));
}
for(const l of armLessons)for(const edited of [false,true]){
 const source=edited?l.source.replace(l.challenge.from,l.challenge.to):l.source;
 await add(l.id,edited?'edited':'starter','model',()=>buildArmModel(source));await add(l.id,edited?'edited':'starter','physical',()=>buildArmFirmware(source));
}
for(const l of rvCases)for(const edited of [false,true]){
 const source=edited?l.source.replace(l.from,l.to):l.source;
 await add('baseline:'+l.id,edited?'edited':'starter','model',()=>assemble(source,factories,bytes));await add('baseline:'+l.id,edited?'edited':'starter','physical',()=>buildPhysical(physicalRvAssembly(l.id,source),{inspectionSymbol:'lab_main'}));
}
await add('firmware-builder','starter','physical',()=>buildPhysical(program));
await writeFile(process.argv[2]??'assembly-diagnostics.json',JSON.stringify({physicalBoardTested:false,records},null,2));console.log(records.length+' builds, '+records.filter(x=>x.diagnostics?.trim()).length+' with diagnostic text, '+records.filter(x=>x.error).length+' failed');

if(records.some(r=>r.error||/end of file not at end of a line|newline inserted/i.test(r.diagnostics??'')))process.exitCode=1;
