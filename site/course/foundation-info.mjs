import {findElfSymbol} from '../elf.mjs';
import {comparisonNotes} from '../shared/architecture-notes.mjs';
import {appendStarterGuide} from '../shared/starter-guide.mjs';
import {communicationsStationNotes} from './communications-station-notes.mjs';
import {runtimeInferenceNotes} from './runtime-inference-notes.mjs';
import {dmaPioScopeNotes} from './dma-pio-scope-notes.mjs';
import {analogueInterfaceNotes} from './analogue-interface-notes.mjs';
import {gpioEventNotes} from './gpio-event-notes.mjs';
import {startupFor,modelLinker} from './build-c.mjs';
export const foundationIds=new Set(['boot-first','boot-stack','c-return','sections-layout','memory-layout','uf2-transfer','clock-reset','led-c']);
// Introductory explanations are paired with actual starter excerpts. They are
// not computed observations, and never overwrite the learner's editor.
export const starterNotes={
  'boot-first':{
    snippets:[
      ['source','.text\n.option norvc\n.globl _start','The lines starting with a dot are assembler directives, not CPU instructions: select the code section, disable compressed instructions for this example, and make _start visible to the linker.'],
      ['source','_start:','A label names an instruction address; it does not itself execute. The first model PC (program counter, the next instruction address) points here.'],
      ['source','addi a0, zero, 7','ADDI means add an immediate number. a0 is the destination register (a small CPU storage location), zero is the source register that always reads 0, and 7 is the immediate number written in the instruction. In the starter, a0 begins at 0 and this instruction writes 0 + 7.'],
      ['source','addi a0, a0, 5','Use the current a0 as the source and add 5. Because these two starter instructions are 32 bits (4 bytes) and do not branch, each advances PC by four.'],
      ['source','hold:\n    j hold','hold is another label. The jump repeatedly sets PC to that address, keeping the last result observable. The model pauses at its instruction budget; this is not a physical boot loop.']
    ],
    prediction:'Before building, predict Current a0 after the second addition and Current next PC after the first Step. Choose Build & step (loads the program without executing), note Current a0 and Current next PC at entry, then Step once. Compare a0 after first instruction and First executed PC. Run more to reach hold before checking the challenge.'
  },
  'boot-stack':{
    snippets:[
      ['startup','lui sp, 0x20082','LUI (load upper immediate) shifts the number left by 12 bits, giving 0x20082000. This is the address just above the model SRAM. sp (x2) is the stack pointer. Stack storage grows toward lower addresses: reserving space subtracts from sp, then releasing it adds back.'],
      ['startup','call main','A call branches to the named function and records the address to resume at in ra (x1, the return address). A return jumps through ra. Calls do not automatically save every register; a function saves/restores state it needs.'],
      ['source','volatile unsigned local = 21;','The model compiler stores this local on the stack. volatile tells the compiler to perform the access rather than discard it or replace it with a constant. Not every C function needs stack storage; this particular program uses it.']
    ],
    prediction:'Predict what Current sp will show after the first Step and whether Lowest observed nonzero sp will be below that address once main runs. Use Build & step, inspect Entry sp, Step once and compare Current sp; Run more to see Returned integer and Current return address (ra). Edit only the C local for the challenge; the prepared startup below is read-only.'
  },
  'c-return':{
    snippets:[
      ['source','extern int add_asm(int a, int b);','extern declares a function implemented in the assembly companion. The C compiler can generate a call before knowing the final address. A symbol is a name for a code or data location; a relocation is a request for the linker to fill in an address or offset.'],
      ['assembly','add a0, a0, a1','The calling convention is the agreed register and stack rules for functions: here a0 and a1 carry the two integer inputs, and a0 carries the return. ADD sums the registers; ret returns to the caller.'],
      ['source','assembly_sum = add_asm(21, 21);','Save the assembly result in a named SRAM word; the C add call independently computes the other sum.']
    ],
    prediction:'Predict whether Assembly sum in SRAM and Returned integer will agree for the starter. Click Build & run; compare the two values and the Actual linked model artifacts sizes. Open the full disassembly (machine bytes translated back into instruction names) and actual object downloads if you want to see the two implementations. The challenge edits only the C call.'
  },
  'sections-layout':{
    snippets:[
      ['source','const unsigned readonly_word __attribute__((section(".rodata"))) = 9;','The constant belongs to read-only data by C and linker intent; the attribute explicitly places it in .rodata. The model does not enforce flash write protection.'],
      ['assembly','la t0, readonly_word\n    lw a0, 0(t0)','LA loads the linked address of the symbol into t0, a temporary register. LW reads a 32-bit word from the address t0 + 0 into a0.'],
      ['source','volatile unsigned zeroed;','This writable variable starts at zero without an initial byte payload; that storage is .bss, marked NOBITS in the ELF table.']
    ],
    prediction:'Predict the Returned sum from Initialized SRAM word plus the constant read into Updated BSS word. Build & run and inspect the named words, then locate .text, .rodata, .data and .bss in Actual linked model artifacts. Compare LOAD file bytes with memory bytes. Build the separate physical candidate to inspect its actual addresses; no need to read its full linker script.'
  },
  'memory-layout':{
    snippets:[
      ['source','volatile unsigned initialized = 12;','The image contains initial bytes for this writable .data word. The model loader copies them into SRAM before any CPU instruction.'],
      ['source','volatile unsigned zeroed;','The loader reserves and clears this .bss storage without reading initial zero bytes from the file. A real flash-based SDK startup performs its own initialization, not the model loader.'],
      ['source','zeroed += 5;','This addition happens during main, after the loader has prepared memory. The companion loads initialized using its linked symbol.']
    ],
    prediction:'Predict the two entry words and which current word changes. Build & step and inspect Initialized word before execution and BSS word before execution; then Run more and compare Initialized SRAM word, Zeroed SRAM word after update and Returned sum. The entry values are retained from actual model entry, not reconstructed from the result.'
  },
  'uf2-transfer':{
    snippets:[
      ['source','return add_marker(7);','The C caller puts 7 into the integer argument register; the assembly routine increments it and returns. Both builds use this editable program.'],
      ['assembly','addi a0, a0, 1','The assembly routine adds one to the same a0 register. The model result and the expected USB serial report are different kinds of evidence.']
    ],
    prediction:'Predict Returned marker and use Build & run to check it. Separately click Build physical candidate UF2; inspect Actual SDK ELF and UF2 metadata (candidate only) for family tag(s), block count and first/last flash targets. The output is a genuine file for a physical target, not proof of transfer or board execution. After the edit, rebuild the model and check, then build a new candidate.'
  },
  'clock-reset':{
    snippets:[
      ['source','REG(CLK+4)=(divisor<<16)|0x8000;','The upper sixteen bits are the integer part and the lower sixteen are the fractional part. 0x8000 represents half, so the starter encodes 4.5. This is configuration, not a measured frequency.'],
      ['source','REG(CLK+0x2000)=ENABLE;','The APB atomic SET alias sets only ENABLE without changing AUXSRC. The model updates ENABLED immediately; the physical firmware waits for actual status with a bounded poll.'],
      ['source','REG(RESETS+0x2000)=PWM_RESET;','Assert only PWM reset via the SET alias. RESET_DONE goes low; TOP cannot be read until the block is released. Other clock configuration remains unchanged.'],
      ['source','clock_state[6]=REG(PWM_TOP);\n    clock_state[7]=REG(CLK+4);','Read actual restored PWM TOP and retained clock divider after release. The firmware records the reads into SRAM before disabling GPOUT0 and restoring its prior configuration.']
    ],
    prediction:'Predict GPOUT0 control while enabled, Programmed 16.16 divider, Hardwired SELECTED, PWM TOP before reset, PWM RESET_DONE while held, PWM RESET_DONE after release, PWM TOP after reset, Divider retained after reset, GPOUT0 control after disable and Returned divisor integer. Build & run, then edit the integer divider from 4 to 8. Compare the register values, not an output waveform.'
  },
  'led-c':{
    snippets:[
      ['source','init_pin(25, 1);','Configure the connection to GPIO25 and allow it to drive an output; the prepared helper selects the pin function and enables the output. The details of these settings are the subject of the next lab.'],
      ['source','#define LED (1u << 25)','A bit mask selects bit 25 without changing the other output bits. The onboard LED is on GPIO25 on non-wireless Pico 2.'],
      ['source','REG(SIO + 0x18) = LED;','This C assignment writes the bit mask to the SIO output-set register, a hardware location at an address rather than ordinary RAM. The REG macro makes the access volatile so the compiler emits the write; it corresponds to the assembly sw store-word instruction. Offset 0x20 instead clears the selected bit.']
    ],
    prediction:'First follow the local GPIO mux and pad assembly comparison link below, use Build & run and observe the modeled LED and output latch. Return to this C lesson. Predict Modeled LED state and SIO output latch, click Build & run and compare with the assembly. Edit only the final OUT_SET write for the challenge; do not change the prepared pin setup.'
  }
};
const texts={
  'boot-first':[
    ['Physical boot (simplified, not executed here)','Normally, the RP2350 immutable boot ROM locates and checks a suitable flash image. The model instead starts at the entry address in SRAM of a linked executable file (ELF). It does not run ROM, select boot media or execute SDK initialization.'],
    ['Actual model entry path','Load file-backed PT_LOAD bytes into SRAM, clear uninitialized memory, set PC to the linked ELF entry, then execute the first instruction when you Step. This path is the observed model; it does not represent any of the physical boot stages before learner code.'],
    ['Physical counterpart','The Pico software development kit (SDK) supplies actual startup. The physical build adapts the model entry and hold into an ordinary called function, preserving the instructional body; its result is reported via USB serial. Keep the labels intact for this adapter.']
  ],
  'boot-stack':[
    ['Why a stack?','A stack is writable memory for temporary values and saved state used during a function call. In this model exercise sp starts at zero until the actual startup instruction runs. The stack must be aligned as required by the function calling convention.'],
    ['Not a bootloader','The linked entry stub calls C main after the model loads the image; it does not choose or load another image. Physical SDK startup sets up its own stack and calls a USB reporting wrapper.']
  ],
  'c-return':[
    ['What enters the linker?','The compiler turns C into a relocatable object file, and the assembler turns assembly into a separate object. Objects contain machine code but are not yet complete programs. The linker joins them, resolves names and offsets, and assigns final addresses in an executable ELF (Executable and Linkable Format).'],
    ['Physical packaging','A separate SDK link adds the runtime and boot metadata; only that physical ELF is packaged into UF2. Old saved drafts remain untouched; Restore starter is optional if you want the new companion example.']
  ],
  'sections-layout':[
    ['What lives where?','Flash retains bytes when powered off; SRAM is writable working memory that loses them when power is removed. ELF sections group instructions (.text), read-only constants (.rodata), initialized writable values (.data), and zero-initialized writable storage (.bss). A linker script decides where sections go.'],
    ['Read the real table','VMA (virtual memory address) is where bytes are used at runtime; LMA (load memory address) is where the image supplies the bytes. In this SRAM-only model both match. A physical SDK image can supply .data bytes from external flash (0x10000000 region) to runtime SRAM (0x20000000 region). NOBITS means memory is reserved with no section bytes in the file. Compare the actual file and memory byte counts in the LOAD segments; no actual flash execution is modeled.']
  ],
  'memory-layout':[
    ['Why initialize memory?','C globals have defined startup values. The ELF loader copies file-backed initial bytes and zero-fills the extra memory before entering the model CPU. The SDK normally copies .data from flash to RAM and clears BSS on a physical board; the model never executes that physical startup.']
  ],
  'uf2-transfer':[
    ['ELF versus UF2','An ELF executable contains linked instructions, data, the entry address and other information for tools. UF2 wraps loadable bytes from the separate SDK ELF in 512-byte transfer blocks; the payload is the data part of a block, and the family number identifies the intended firmware target. A candidate is a built file for that target, not an observed result.'],
    ['Offline physical workflow','Prepare offline use and a local USB serial terminal while connected. Save existing firmware/data, build and download the physical UF2, disconnect USB, hold BOOTSEL while reconnecting, release when the RP2350 volume mounts, copy the matching .uf2, wait for eject/reboot, then open the serial port. The SDK wrapper is intended to print the actual return as a result=0x… report; only a connected-board observation can verify it. Do not transfer the model ELF.'],
    ['Transfer is not boot','BOOTSEL is ROM USB programming mode. After transfer/reboot the ROM normally selects the flash image and SDK startup calls the program. These are separate events; actual board execution remains NOT TESTED.']
  ],
  'clock-reset':[
    ['Different reset domains','Reset of the PWM peripheral is not a processor reset or boot. The model begins with all supported peripherals held in reset, but the clock generator has its specified reset configuration. The physical candidate instead runs after real SDK startup.'],
    ['What is and is not modeled','GPOUT0 only: AUXSRC PLL_SYS (reset), clk_sys or clk_ref, ENABLE/ENABLED, nonzero-integer 16.16 DIV and hardwired SELECTED. ENABLED and RESET_DONE are instantaneous in the model. No PLL, main clock tree, elapsed settling time, GPIO output or frequency measurement.']
  ],
  'led-c':[
    ['From instructions to a peripheral','GPIO means general-purpose input/output. The CPU writes memory-mapped SIO (single-cycle I/O) registers that store the output state and enable its drive. The non-W Pico 2 onboard LED is on GPIO25, unlike the wireless variant. A latch alone is not a measured pin voltage.']
  ]
};
const el=(tag,text)=>{let e=document.createElement(tag);e.textContent=text;return e;};
function link(text,url){const a=el('a',text);a.href=url;return a;}
// Routes verified against the published sister course, not inferred slugs.
export const enrichment={
  'boot-first':[['Meet the machine','meet-the-machine'],['From instruction fetch to the next PC','fetch-to-next-pc']],
  'boot-stack':[['Call and return from a leaf function','leaf-call'],['Allocate a stack frame and save return bytes','stack-frame']],
  'c-return':[['From pseudo-instruction to linked machine code','pseudo-instructions-and-linking']],
  'sections-layout':[['Linker scripts and memory placement','linker-scripts-placement']],
  'abi-mixed':[['Agree on argument and return registers','argument-return-convention'],['Call assembly from C, and C from assembly','c-assembly-interoperability']]
};
const sister='https://snowch.github.io/riscv-assembly-lab/lessons/';
function bootDiagram(){
  const figure=el('figure',''),path=el('ol','');figure.className='boot-diagram';path.className='boot-path';
  path.setAttribute('aria-label','Simplified physical RP2350 flash boot sequence; not executed in the model');
  for(const label of ['Power or reset','RP2350 boot ROM','Select bootable flash image','Image entry and SDK startup','Learner code'])path.append(el('li',label));
  figure.append(path,el('figcaption','Physical flash boot concept — not an emulator trace. BOOTSEL transfer is a separate ROM path.'));return figure;
}
export function renderFoundation(host,id){
  host.replaceChildren();const compare={ 'c-return':'arm-add','abi-mixed':'arm-call','compare-loop':'arm-loop','compare-memory':'arm-memory','led-c':'arm-gpio'}[id];
  host.hidden=!foundationIds.has(id)&&!compare&&!gpioEventNotes[id]&&!analogueInterfaceNotes[id]&&!dmaPioScopeNotes[id]&&!runtimeInferenceNotes[id]&&!communicationsStationNotes[id];if(host.hidden)return;
  for(const [heading,body] of texts[id]??[]){
    host.append(el('h3',heading),el('p',body));
    if(id==='boot-first'&&heading.startsWith('Physical boot'))host.append(bootDiagram());
  }
  const notes=starterNotes[id]??gpioEventNotes[id]??analogueInterfaceNotes[id]??dmaPioScopeNotes[id]??runtimeInferenceNotes[id]??communicationsStationNotes[id]??comparisonNotes[id];
  if(notes)appendStarterGuide(host,notes,{sourceLabel:id==='boot-first'?'Assembly editor':'C editor'});
  if(id==='boot-stack'||id==='sections-layout'){
    const title=el('h4',id==='boot-stack'?'Prepared model startup (read-only)':'Model linker script (read-only)');
    const pre=el('pre',id==='boot-stack'?startupFor(id).split('# Freestanding byte helpers')[0]:modelLinker);pre.tabIndex=0;host.append(title,pre);
  }
  if(id==='led-c'){
    const p=el('p','Assembly comparisons: ');p.append(link('GPIO mux and pad','../assembly/?profile=led'),document.createTextNode(' · '),link('SIO-only LED reference','../assembly/?profile=baseline'));host.append(p);
  }
  if(compare){const p=el('p','Architecture comparison: ');p.append(link('Open the corresponding Thumb exercise','../arm/?lab='+compare));host.append(p);}
  if(enrichment[id]){
    const p=el('p','Optional RISC-V Assembly Lab reading (online; not required for this Pico lab): ');
    for(const [i,[title,slug]] of enrichment[id].entries()){if(i)p.append(document.createTextNode(' · '));p.append(link(title,sister+slug+'/'));}
    host.append(p,el('p','The sister course illustrates CPU concepts using RV64; these Pico experiments use RV32 and are fully self-contained offline.'));
  }
  if(id==='boot-first'||id==='uf2-transfer'){
    const p=el('p','Official references (online, instructions above work offline): ');p.append(link('RP2350 datasheet','https://datasheets.raspberrypi.com/rp2350/rp2350-datasheet.pdf'),document.createTextNode(' · '),link('Pico C/C++ SDK documentation','https://www.raspberrypi.com/documentation/microcontrollers/c_sdk.html'));host.append(p);
  }
}
const hex=n=>'0x'+(n>>>0).toString(16).padStart(8,'0');
// Parse actual little-endian ELF32 tables; no expected addresses or sizes.
export function elfFacts(bytes){
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),w=p=>d.getUint32(p,true),h=p=>d.getUint16(p,true);
  if(bytes.length<52||w(0)!==0x464c457f||d.getUint8(4)!==1||d.getUint8(5)!==1)throw Error('Expected actual ELF32 bytes');
  const sh=w(32),sn=h(48),ss=h(46),si=h(50),ph=w(28),pn=h(44),ps=h(42);
  if(ss!==40||si>=sn||sh+sn*ss>bytes.length||(pn&&(ps!==32||ph+pn*ps>bytes.length)))throw Error('Invalid ELF tables');
  const strings=sh+si*ss,start=w(strings+16),end=start+w(strings+20);
  if(end>bytes.length)throw Error('Invalid section names');
  const sections=[];
  for(let i=1;i<sn;i++){
    const p=sh+i*ss,n=start+w(p);if(n>=end)throw Error('Invalid section name');
    let stop=n;while(stop<end&&bytes[stop])stop++;
    const name=new TextDecoder().decode(bytes.subarray(n,stop)),type=w(p+4),flags=w(p+8);
    if(flags&2)sections.push({name,address:w(p+12),size:w(p+20),fileOffset:type===8?null:w(p+16),type:type===8?'NOBITS':'File-backed'});
  }
  const loads=[];for(let i=0;i<pn;i++){const p=ph+i*ps;if(w(p)===1)loads.push({fileOffset:w(p+4),vma:w(p+8),lma:w(p+12),fileBytes:w(p+16),memoryBytes:w(p+20)});}
  for(const s of sections){
    // ELF section VMA alone does not establish where initial bytes are
    // stored. Match both the file offset and runtime address to PT_LOAD.
    const candidates=s.fileOffset===null||!s.size?[]:loads.filter(l=>
      s.address>=l.vma&&s.address+s.size<=l.vma+l.fileBytes&&
      s.fileOffset===l.fileOffset+s.address-l.vma&&s.fileOffset+s.size<=bytes.length);
    const lmas=[...new Set(candidates.map(l=>l.lma+s.address-l.vma))];
    s.lma=lmas.length===1?lmas[0]:null;
  }
  return {entry:w(24),sections,loads};
}
// Evidence for a named 32-bit word only if its ELF symbol and section
// really exist. No bytes are invented for NOBITS or unmapped sections.
export function wordImage(bytes,f,name){
  let vma;try{vma=findElfSymbol(bytes,name,4);}catch{return null;}
  const section=f.sections.find(s=>vma>=s.address&&vma+4<=s.address+s.size);
  if(!section)return null;
  if(section.type==='NOBITS')return {name,vma,lma:null,value:null,type:section.type};
  const delta=vma-section.address,offset=section.fileOffset+delta;
  if(section.lma===null||offset+4>bytes.length)return null;
  const value=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(offset,true);
  return {name,vma,lma:section.lma+delta,value,type:section.type};
}
export function uf2Facts(bytes){
  if(!bytes.length||bytes.length%512)throw Error('Invalid UF2 length');
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),w=p=>d.getUint32(p,true),blocks=bytes.length/512,families=new Set(),payloads=new Set(),targets=[];
  for(let p=0;p<bytes.length;p+=512){
    if(w(p)!==0x0a324655||w(p+4)!==0x9e5d5157||w(p+508)!==0x0ab16f30)throw Error('Invalid UF2 block magic');
    if(w(p+8)&0x2000){families.add(w(p+28));payloads.add(w(p+16));}
    const addr=w(p+12);if(addr>=0x10000000&&addr<0x10400000)targets.push(addr);
  }
  return {blocks,families:[...families],payloads:[...payloads],firstFlash:targets.length?Math.min(...targets):null,lastFlash:targets.length?Math.max(...targets):null};
}
export function renderFoundationArtifacts(host,id,data,physical=false){
  host.replaceChildren();host.hidden=!foundationIds.has(id)||!data;if(host.hidden)return;
  const f=elfFacts(data.elf);
  host.append(el('h3',physical?'Actual SDK ELF and UF2 metadata (candidate only)':'Actual linked model artifacts'),el('p','ELF entry '+hex(f.entry)+' · '+data.elf.length+' ELF bytes · '+data.object.length+' '+(id==='boot-first'&&!physical?'assembled':'C object')+' bytes'+(data.assemblyObject?' · '+data.assemblyObject.length+' assembled startup/companion object bytes':'')));
  const table=el('pre','Allocated section      Runtime VMA   File-backed LMA   bytes    storage\n'+f.sections.map(s=>s.name.padEnd(23)+hex(s.address)+'   '+(s.lma===null?'—'.padEnd(10):hex(s.lma))+'   '+String(s.size).padStart(6)+'   '+s.type).join('\n')+'\n\nLOAD segments\n'+f.loads.map(s=>'VMA '+hex(s.vma)+' · LMA '+hex(s.lma)+' · file '+s.fileBytes+' B · memory '+s.memoryBytes+' B').join('\n'));table.tabIndex=0;host.append(table);
  host.append(el('p','VMA is the address used at runtime. File-backed LMA is derived from the matching ELF LOAD segment; — means no mapped file payload (including NOBITS). This is link-image metadata, not a startup trace.'));
  if(['sections-layout','memory-layout'].includes(id)){
    const list=el('ul','');list.setAttribute('aria-label','Actual named word image evidence');
    for(const name of ['initialized','zeroed']){
      const w=wordImage(data.elf,f,name);
      list.append(el('li',w?name+' · VMA '+hex(w.vma)+(w.lma===null?' · NOBITS, no initial file bytes':' · LMA '+hex(w.lma)+' · initial file word '+w.value):name+' · Symbol or mapped file bytes unavailable'));
    }
    host.append(list);
  }
  if(physical){
    const u=uf2Facts(data.firmware);host.append(el('p',u.blocks+' UF2 blocks × 512 bytes; family tag(s) '+u.families.map(hex).join(', ')+'; payload size(s) '+u.payloads.join(', ')+' bytes'+(u.firstFlash===null?'':'; first / last flash block target '+hex(u.firstFlash)+' / '+hex(u.lastFlash))+'. These are actual file bytes, not evidence of transfer or execution.'));
    const details=el('details',''),summary=el('summary','Inspect the exact SDK linker script');const pre=el('pre',data.linkerScript);pre.tabIndex=0;details.append(summary,pre);host.append(details);
  }else host.append(link('Inspect full disassembly and download actual objects','#artifact-panel'));
}
