import {withFinalNewline} from '../site/shared/tool-source.mjs';
// Independent native GCC cross-check: identical C source, same program-entry model.
// Not a physical board test and not a claim of byte-identical compiler output.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {CLOCKS} from '../site/clocks.mjs';
import {RESETS} from '../site/board-bus.mjs';
import {PWM_RESET} from '../site/peripherals.mjs';
import {elfFacts,wordImage} from '../site/course/foundation-info.mjs';
import {findElfSymbol} from '../site/elf.mjs';
import {startupFor,modelLinker} from '../site/course/build-c.mjs';
import {pioHeader} from '../site/course/build-pio.mjs';
import {compileC} from '../tests/c-fixture.mjs';
import {BoardMachine} from '../site/board-machine.mjs';
import {captureCases,capturePattern} from '../tests/capture-cases.mjs';
import {digitalFromWords} from '../site/course/digital-capture.mjs';
import {displayCases,expectedFrame} from '../tests/display-cases.mjs';
import {persistenceCases} from '../tests/persistence-cases.mjs';
import {stationCases} from '../tests/station-cases.mjs';
import {lessons,observe,matches} from '../site/course/lessons.mjs';
const native=resolve(process.env.PICO_NATIVE_TOOLS??'.native-tools');
const dir=resolve(process.argv[2]??'firmware-evidence/course-native');
await mkdir(dir,{recursive:true});
const gcc=join(native,'bin','riscv32-pico-elf-gcc');
const as=join(native,'bin','riscv32-pico-elf-as');
const ld=join(native,'bin','riscv32-pico-elf-ld');
const args=['-march=rv32imac_zicsr','-mabi=ilp32','-mno-relax'];
const file=n=>join(dir,n);
await writeFile(file('model.ld'),modelLinker);
const records=[];
const piosdk=resolve('.reference-sdk/tools/pioasm');
if(lessons.some(l=>l.pio)){
  await writeFile(file('version.h'),'#define PIOASM_VERSION_STRING "2.3.1"\n');
  const cpp=['main.cpp','pio_assembler.cpp','pio_disassembler.cpp','gen/lexer.cpp','gen/parser.cpp','c_sdk_output.cpp','python_output.cpp','hex_output.cpp','json_output.cpp','ada_output.cpp','go_output.cpp'];
  execFileSync('g++',['-std=c++17','-O2','-I'+piosdk,'-I'+join(piosdk,'gen'),'-I'+dir,...cpp.map(n=>join(piosdk,n)),'-o',file('pioasm')]);
}
for(const l of lessons){
  // Native checker runs each default lesson and challenge on the identical model.
  const cases=[['starter',l.source,l.expect,l.pio,l.fixture],['challenge',l.challenge.target==='pio'?l.source:l.source.replace(l.challenge.from,l.challenge.to),l.challenge.expect,l.challenge.target==='pio'?l.pio.replace(l.challenge.from,l.challenge.to):l.pio,l.fixture]];
  if(l.id==='station-location')for(const c of stationCases)cases.push([c.name,c.sourceEdit?l.source.replace(...c.sourceEdit):l.source,c.expected,undefined,c.fixture,c.telemetry]);
  if(l.id==='i2c-display')for(const c of displayCases)cases.push([c.name,c.edit?l.source.replace(...c.edit):l.source,c.expected,undefined,c.fixture,undefined,c.width??0,c.byte??255]);
  if(l.id==='pio-capture')for(const c of captureCases)cases.push([c.name,c.edit?l.source.replace(...c.edit):l.source,c.expected,c.pioEdit?l.pio.replace(...c.pioEdit):l.pio,c.fixture??l.fixture,undefined,undefined,undefined,c.bits]);
  if(l.id==='machine-ecall')cases.push(['invalid enable',l.source.replace('enable=0','enable=2'),{result:0xffffffff,traps:0},undefined,l.fixture]);
  if(l.id==='clock-reset')cases.push(['invalid divisor',l.source.replace('divisor=4','divisor=0'),{result:0xffffffff},undefined,l.fixture]);
  if(l.id==='fram-log')for(const c of persistenceCases.slice(2))cases.push([c.name,c.edit?l.source.replace(...c.edit):l.source,c.expected,undefined,c.fixture]);
  for(const [name,source,expect,pio,fixture,telemetry,displayWidth,displayByte,captureBits] of cases){
    let header='';
    if(pio){
      await writeFile(file('program.pio'),withFinalNewline(pio));
      execFileSync(file('pioasm'),['-o','json',file('program.pio'),file('program.json')]);
      header=pioHeader(JSON.parse(await readFile(file('program.json'),'utf8')));
      const wasm=await compileC(source,l.assembly,pio);
      if(wasm.pio.header!==header)throw Error(l.id+' native/WASM pioasm output mismatch');
    }
    const pure=l.language==='assembly';
    if(!pure){
      await writeFile(file('program.c'),header+source);
      execFileSync(gcc,[...args,'-O1','-ffreestanding','-fno-stack-protector','-msmall-data-limit=0','-c',file('program.c'),'-o',file('program.o')]);
    }
    await writeFile(file('startup.s'),withFinalNewline(pure?source:startupFor(l.id)+'\n'+(l.assembly??'')));
    execFileSync(as,[...args,file('startup.s'),'-o',file('startup.o')]);
    execFileSync(ld,['-melf32lriscv','--no-relax','-T',file('model.ld'),file('startup.o'),...(pure?[]:[file('program.o')]),'-o',file('program.elf')]);
    const m=new BoardMachine(await readFile(file('program.elf')),l.machine);
    m.setInput(3,l.inputLevel??false);m.bus.devices.configure(fixture);
    m.run(Math.max(l.budget??2000,10000));
    const actual=observe(m);if(!matches(actual,expect))throw Error(l.id+' '+name+': '+JSON.stringify({actual,expect}));
    if(l.id==='machine-ecall'){
      const elf=await readFile(file('program.elf')),ecall=findElfSymbol(elf,'lab_ecall'),resume=findElfSymbol(elf,'lab_resume'),handler=findElfSymbol(elf,'lab_exception_handler');
      const words=m.readInspectedWords().exception_state.values,enabled=name==='challenge';
      const expected=name==='invalid enable'?Array(10).fill(0):[1,11,ecall,enabled?0x1880:0x1800,resume,resume,enabled?8:0,enabled?0x88:0x80,1,1];
      const t=m.traps[0];
      if(m.pc!==m.holdAddress||resume!==ecall+4||m.memory(ecall,4)!==0x73||JSON.stringify(words)!==JSON.stringify(expected)||
        (name==='invalid enable'?m.traps.length!==0:!t||t.cause!==11||t.mepc!==ecall||t.pc!==ecall||t.vector!==handler||
        (t.mstatusEntry&0x1888)!==(enabled?0x1880:0x1800)||(t.mstatusBefore&8)!==(enabled?8:0))||
        m.cpu.csrs[0x300]&8)throw Error(name+' native ECALL snapshot mismatch');
      records.push({id:l.id,case:name,actual,exceptionWords:words,trap:m.traps[0]??null});continue;
    }
    if(l.id==='machine-timer-irq'){
      const t=m.traps[0];
      if(!t||t.cause!==0x80000007||t.mepc!==t.pc||(t.mstatusEntry&0x1888)!==0x1880)throw Error('native timer trap entry mismatch');
      records.push({id:l.id,case:name,actual,trap:t});continue;
    }
    if(l.id==='clock-reset'){
      const div=name==='starter'?4:name==='challenge'?8:0;
      const words=m.readInspectedWords().clock_state.values;
      const expectWords=div?[0x10000900,(div<<16)|0x8000,1,123,0,1,65535,(div<<16)|0x8000,0x100,1]:Array(10).fill(0);
      if(m.pc!==m.holdAddress||JSON.stringify(words)!==JSON.stringify(expectWords)||m.memory(CLOCKS,4)!==0||m.memory(CLOCKS+4,4)!==0x10000||
         (m.memory(RESETS+8,4)&PWM_RESET)!==(div?PWM_RESET:0))throw Error(l.id+' '+name+' native clock/reset mismatch');
      records.push({id:l.id,case:name,actual,clockWords:words});continue;
    }
    if(l.id==='sections-layout'){
      const elf=await readFile(file('program.elf')),f=elfFacts(elf),init=wordImage(elf,f,'initialized'),zeroed=wordImage(elf,f,'zeroed');
      if(!init||init.vma!==init.lma||init.value!==12||zeroed?.type!=='NOBITS'||zeroed.lma!==null)throw Error('Native model word image mismatch');
      records.push({id:l.id,case:name,actual,wordImages:[init,zeroed]});continue;
    }
    if(l.id==='fram-log'){
      const c=persistenceCases.find(c=>c.name===name);
      const bytes=[...m.bus.devices.fram.bytes.slice(0,10)];
      if(m.pc!==m.holdAddress||JSON.stringify(bytes)!==JSON.stringify(c.bytes)||!m.bus.devices.fram.bytes.slice(10).every(b=>b===255))throw Error(l.id+' '+name+' native FRAM mismatch');
      records.push({id:l.id,case:name,actual,framBytes:bytes});continue;
    }
    if(l.id==='pio-capture'){
      const expected=captureBits??capturePattern(name==='starter'?4:2),actualCapture=digitalFromWords(m.readInspectedWords());
      if(m.pc!==m.holdAddress||!actualCapture||JSON.stringify(actualCapture.samples)!==JSON.stringify(expected))throw Error(l.id+' '+name+' native capture/return mismatch');
    }
    if(l.id==='i2c-display'){
      const width=displayWidth??(name==='starter'?32:64);
      if(m.pc!==m.holdAddress||!Buffer.from(m.bus.devices.oled.ram).equals(expectedFrame(width,displayByte??255)))throw Error(l.id+' '+name+' native RAM/return mismatch');
    }
    if(telemetry){
      if(m.pc!==m.holdAddress||JSON.stringify(m.bus.devices.modem.telemetry)!==JSON.stringify(telemetry))throw Error(l.id+' '+name+' native telemetry/return mismatch');
      records.push({id:l.id,case:name,actual,telemetry:m.bus.devices.modem.telemetry});
    }else records.push({id:l.id,case:name,actual});
  }
}
await writeFile(file('course-native-results.json'),JSON.stringify({compiler:execFileSync(gcc,['--version'],{encoding:'utf8'}).split('\n')[0],physical:false,records},null,2));
console.log('PASS: '+records.length+' native-GCC-compiled lesson cases in the program-entry model (not physical execution).');
