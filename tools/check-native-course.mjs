// Independent native GCC cross-check: identical C source, same program-entry model.
// Not a physical board test and not a claim of byte-identical compiler output.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {startup} from '../site/course/build-c.mjs';
import {script} from '../site/assemble.mjs';
import {BoardMachine} from '../site/board-machine.mjs';
import {lessons,observe,matches} from '../site/course/lessons.mjs';
const native=resolve(process.env.PICO_NATIVE_TOOLS??'.native-tools');
const dir=resolve(process.argv[2]??'firmware-evidence/course-native');
await mkdir(dir,{recursive:true});
const gcc=join(native,'bin','riscv32-pico-elf-gcc');
const as=join(native,'bin','riscv32-pico-elf-as');
const ld=join(native,'bin','riscv32-pico-elf-ld');
const args=['-march=rv32imac','-mabi=ilp32','-mno-relax'];
const file=n=>join(dir,n);
await writeFile(file('model.ld'),script.replace('ENTRY(main)','ENTRY(_start)'));
const records=[];
for(const l of lessons){
  // Native checker runs each default lesson and challenge on the identical model.
  for(const [name,source,expect] of [['starter',l.source,l.expect],['challenge',l.source.replace(l.challenge.from,l.challenge.to),l.challenge.expect]]){
    await writeFile(file('program.c'),source);
    await writeFile(file('startup.s'),startup+'\n'+(l.assembly??''));
    execFileSync(gcc,[...args,'-O1','-ffreestanding','-fno-stack-protector','-msmall-data-limit=0','-c',file('program.c'),'-o',file('program.o')]);
    execFileSync(as,[...args,file('startup.s'),'-o',file('startup.o')]);
    execFileSync(ld,['-melf32lriscv','--no-relax','-T',file('model.ld'),file('startup.o'),file('program.o'),'-o',file('program.elf')]);
    const m=new BoardMachine(await readFile(file('program.elf')));
    m.setInput(3,l.inputLevel??false);m.bus.devices.configure(l.fixture);
    m.run(Math.max(l.budget??2000,10000));
    const actual=observe(m);if(!matches(actual,expect))throw Error(l.id+' '+name+': '+JSON.stringify({actual,expect}));
    records.push({id:l.id,case:name,actual});
  }
}
await writeFile(file('course-native-results.json'),JSON.stringify({compiler:execFileSync(gcc,['--version'],{encoding:'utf8'}).split('\n')[0],physical:false,records},null,2));
console.log('PASS: '+records.length+' native-GCC-compiled lesson cases in the program-entry model (not physical execution).');
