import {physicalExceptionAssembly} from './lessons/machine-exception.mjs';
import {withFinalNewline} from '../shared/tool-source.mjs';
import {physicalBootFirst,bootFirstPhysicalC} from './lessons/foundations.mjs';
// Physical candidate: actual TinyCC RV32 object + GNU link with pinned Pico SDK
// runtime + the sister course UF2 converter. Never packages the virtual ELF.
import {pico2Uf2} from '../vendor/pico2/uf2.js';
import {scopeIds} from './lessons/scope.mjs';
import {scopeSetup,scopeReport} from './physical-scope.mjs';
import {serialProfiles,physicalSerialBody,hasPhysicalReport,hasPhysicalAdc,requiresExtendedRuntime} from './physical-peripherals.mjs';
import {concurrencyProfiles,concurrencyBody,concurrencyAssembly,concurrencySetup} from './physical-concurrency.mjs';
import {replayHelper} from './physical-replay.mjs';
import {assemblePio} from './build-pio.mjs';
import {uartSetup,spiSetup} from './lessons/peripherals.mjs';
import {lessons} from './lessons.mjs';
import {stationSpiSetup} from './lessons/communications.mjs';
import {digitalCaptureReport} from './physical-capture.mjs';
import {stationReport} from './physical-station.mjs';
const serialWrapper=`
#undef main
extern int stdio_init_all(void);
extern int stdio_put_string(const char *,int,int,int);
extern void sleep_ms(unsigned);
int main(void) {
    stdio_init_all();
    /* PHYSICAL_SETUP */
    unsigned result=(unsigned)lab_main();
    char text[19]="result=0x00000000";
    unsigned i;
    for(i=0;i<8;i++){
        unsigned digit=(result>>(28-i*4))&15;
        text[9+i]=digit<10?'0'+digit:'a'+digit-10;
    }
    for(;;){stdio_put_string(text,-1,1,1);/* PHYSICAL_REPORT */ sleep_ms(1000);}
}
`;
export function physicalBody(id,source){
  const l=lessons.find(x=>x.id===id);
  if(id==='boot-first')return bootFirstPhysicalC;
  if(!l||l.hardware.profile==='none')throw Error('Matching physical profile unavailable.');
  if(scopeIds.has(id))return source+'\n'+scopeReport;
  if(id==='pio-capture')return source+'\n'+digitalCaptureReport;
  if(concurrencyProfiles.has(id))return concurrencyBody(id,source);
  if(id==='station-location'){
    const prefix=uartSetup+stationSpiSetup;
    if(!source.startsWith(prefix))throw Error('Physical station requires the unmodified starter support helper; edit the learner body below it.');
    return replayHelper(l.fixture)+physicalSerialBody('station-storage',spiSetup+source.slice(prefix.length))+stationReport;
  }
  if(serialProfiles.has(id))return physicalSerialBody(id,source);
  if(l.hardware.profile==='replay'){
    if(!source.startsWith(uartSetup))throw Error('Physical replay requires the unmodified UART support helper. Edit the parser below the helper.');
    source=replayHelper(l.fixture)+source.slice(uartSetup.length);
  }
  return source;
}
export function physicalSource(id,source){
  const l=lessons.find(x=>x.id===id);
  // SDK adc_gpio_init semantics: select NULL, disable digital receiver/pulls,
  // clear isolation and keep output disabled, verified against SDK headers.
  const analog=(l?.hardware.profile==='analog'&&id!=='temperature-fixed')||hasPhysicalAdc(id)||scopeIds.has(id);
  const setup=analog?`unsigned pin;for(pin=26;pin<=28;pin++){
        *(volatile unsigned*)(0x40028000u+4+8*pin)=31;
        *(volatile unsigned*)(0x40038000u+4+4*pin)=0x92;
    }`:'';
  const startup=concurrencyProfiles.has(id)?concurrencySetup(id):scopeIds.has(id)?scopeSetup:'';
  return '#define main lab_main\n'+physicalBody(id,source)+'\n'+serialWrapper.replace('/* PHYSICAL_SETUP */',setup+startup).replace('/* PHYSICAL_REPORT */',(hasPhysicalReport(id)||concurrencyProfiles.has(id)||scopeIds.has(id)||id==='station-location'||id==='pio-capture')?'physical_report();':'');
}
export async function buildPhysicalC({id,source,assembly='',pioSource=''},factories,bytes){
  if(!source.trim()||new TextEncoder().encode(source+assembly+pioSource).length>65536)throw Error('Enter between 1 and 65536 bytes of source.');
  const lesson=lessons.find(l=>l.id===id);
  if(requiresExtendedRuntime(id)&&!bytes.extendedRuntime)throw Error('Extended physical SDK runtime required.');
  const runtime=requiresExtendedRuntime(id)?bytes.extendedRuntime:bytes.runtime,script=requiresExtendedRuntime(id)?bytes.extendedScript:bytes.script;
  if(id==='boot-first')assembly=physicalBootFirst(source);
  if(id==='machine-ecall')assembly=physicalExceptionAssembly(assembly);
  if(concurrencyProfiles.has(id))assembly=concurrencyAssembly(id,assembly,lesson.assembly);
  if(assembly)assembly=withFinalNewline(assembly);
  if(Boolean(lesson?.pio)!==Boolean(pioSource))throw Error('Physical PIO profile requires its editable PIO source.');
  const pio=pioSource?await assemblePio(pioSource,factories.pio,bytes.pio):null;
  const fullSource=(pio?.header??'')+physicalSource(id,source);
  let diagnostics=pio?.diagnostics??'',inspection='';
  const log=line=>{if(diagnostics.length<32000)diagnostics+=line+'\n';};
  const opts={noInitialRun:true,print:log,printErr:log};
  try{
    const c=await factories.c({...opts,wasmBinary:bytes.c});
    c.FS.writeFile('physical.c',fullSource);
    if(c.callMain(['-nostdinc','-c','physical.c','-o','physical.o']))throw Error('Physical C compilation failed');
    const object=Uint8Array.from(c.FS.readFile('physical.o'));
    const l=await factories.ld({...opts,wasmBinary:bytes.ld});
    l.FS.writeFile('physical.o',object);l.FS.writeFile('runtime.o',new Uint8Array(runtime));l.FS.writeFile('runtime.ld',script);
    const args=['-melf32lriscv','--gc-sections','-z','max-page-size=4096','--no-warn-rwx-segments','--require-defined=main','-T','runtime.ld','physical.o'];
    if(assembly){
      const a=await factories.as({...opts,wasmBinary:bytes.as});a.FS.writeFile('companion.s',assembly);
      if(a.callMain(['-march=rv32imac_zicsr','-mabi=ilp32','-mno-relax','companion.s','-o','companion.o']))throw Error('Companion assembly failed');
      l.FS.writeFile('companion.o',a.FS.readFile('companion.o'));args.push('companion.o');
    }
    if(l.callMain([...args,'runtime.o','-o','physical.elf']))throw Error('Physical SDK link failed');
    const elf=Uint8Array.from(l.FS.readFile('physical.elf'));
    if(elf.length>256*1024)throw Error('Physical ELF exceeds 256 KiB');
    const firmware=pico2Uf2(elf);
    const dump=line=>{if(inspection.length<65536)inspection+=line+'\n';};
    const o=await factories.objdump({noInitialRun:true,wasmBinary:bytes.objdump,print:dump,printErr:log});
    o.FS.writeFile('physical.elf',elf);
    if(o.callMain(['-h','--disassemble=lab_main','physical.elf']))throw Error('Physical disassembly failed');
    const helper={ 'boot-first':'boot_first','c-return':'add_asm','sections-layout':'read_word','memory-layout':'load_initialized','uf2-transfer':'add_marker','machine-ecall':'isr_riscv_machine_exception'}[id];
    if(helper){
      const a=await factories.objdump({noInitialRun:true,wasmBinary:bytes.objdump,print:dump,printErr:log});
      a.FS.writeFile('physical.elf',elf);
      if(a.callMain(['--disassemble='+helper,'physical.elf']))throw Error('Physical helper disassembly failed');
    }
    return {elf,object,firmware,fullSource,physicalAssembly:assembly,physicalPioSource:pio?.assembledSource??'',diagnostics,inspection,linkerScript:script};
  }catch(e){throw Error(diagnostics.trim()||String(e.message||e));}
}
