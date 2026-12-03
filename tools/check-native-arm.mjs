import {withFinalNewline} from '../site/shared/tool-source.mjs';
// Native ARM assembly validation against the same functional model, not hardware.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {script} from '../site/assemble.mjs';
import {ArmMachine} from '../site/arm/machine.mjs';
import {armLessons,observeArm} from '../site/arm/lessons.mjs';
const dir=resolve(process.argv[2]??'firmware-evidence/arm-native');
const prefix=process.env.ARM_NATIVE_PREFIX??resolve('.native-tools/arm/usr/bin/arm-none-eabi-');
await mkdir(dir,{recursive:true});const file=n=>join(dir,n);
await writeFile(file('model.ld'),script);
const records=[];
for(const l of armLessons)for(const [name,s,expect] of [['starter',l.source,l.expect],['challenge',l.source.replace(l.challenge.from,l.challenge.to),l.challenge.expect]]){
  await writeFile(file('program.s'),withFinalNewline(s));
  execFileSync(prefix+'as',['-mcpu=cortex-m33','-mthumb',file('program.s'),'-o',file('program.o')]);
  execFileSync(prefix+'ld',['-marmelf','--require-defined=main','-T',file('model.ld'),file('program.o'),'-o',file('program.elf')]);
  const m=new ArmMachine(await readFile(file('program.elf')));m.run(200);const actual=observeArm(m);
  if(!Object.entries(expect).every(([k,v])=>actual[k]===v)||m.bus.access(m.pc,2)!==0xe7fe)throw Error(l.id+' '+name+' '+JSON.stringify(actual));
  records.push({id:l.id,case:name,actual});
}
await writeFile(file('arm-native-results.json'),JSON.stringify({assembler:execFileSync(prefix+'as',['--version'],{encoding:'utf8'}).split('\n')[0],physical:false,records},null,2));
console.log('PASS: '+records.length+' native ARM assembled cases in the program-entry model (not physical execution).');
