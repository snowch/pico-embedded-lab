import {startupFor,modelLinker} from './build-c.mjs';
export const foundationIds=new Set(['boot-first','boot-stack','c-return','sections-layout','memory-layout','uf2-transfer','led-c']);
const texts={
  'boot-first':[
    ['Physical boot (simplified, not executed here)','This is the ordinary flash case: the RP2350 immutable on-chip ROM locates and checks a suitable image. ROM also supports other paths. The model skips ROM, boot selection, flash and SDK initialization.'],
    ['What to do','The assembly begins at _start, the entry address in the actual ELF. Choose Build & step, note PC and a0 before any instruction, then Step once. The PC is the address of the next instruction; ADDI writes a register. Run more to reach the final hold loop. A hold loop just preserves the model observation.'],
    ['Physical counterpart','The SDK owns the actual entry. The build adapts the visible _start/hold into an ordinary called function and preserves the instructional body. Its return value is reported over USB serial, not an observation of ROM execution. Keep the entry and hold labels intact when editing for this candidate.']],
  'boot-stack':[
    ['Why a stack?','Calls need temporary storage and a way to return. The stack pointer (sp, x2) locates writable stack memory and must obey the ABI alignment. A call sets the return address (ra, x1); a C function may reserve space for locals on the stack.'],
    ['What is prepared?','This model starts with sp zero and executes the visible startup below before the C main. LUI establishes sp at the top of modeled SRAM (the stack grows down). Build & step, Step once, observe sp; step or Run more to see the call and return. Only the C editor changes in this challenge.'],
    ['Not a bootloader','This startup is a linked entry stub after loading the image, not the ROM or a program that chooses or loads another image. The physical SDK uses its own real startup and USB wrapper.']],
  'c-return':[
    ['What enters the linker?','A compiler translates C to machine code in a relocatable object; an assembler translates textual instructions to a separate object. The linker resolves symbols and relocations and assigns addresses, producing an executable ELF. Open Actual build artifacts and compare the C object, assembled object (startup + companion), ELF and GNU disassembly.'],
    ['Compare','Both add and add_asm compute a sum independently. The actual assembly_sum is a stored SRAM word. Change only the C call for the challenge; the assembly result provides a comparison, not a second expected answer. Old saved drafts are retained; Restore starter is optional if you want the new companion example.'],
    ['Physical packaging','A separate SDK link adds real runtime/boot metadata; only that physical ELF is packaged into UF2.']],
  'sections-layout':[
    ['What lives where?','.text contains instructions, .rodata read-only constants, .data initialized writable objects, and .bss zero-initialized writable storage without file-backed initial values. The ELF section table describes these; a linker script assigns addresses.'],
    ['Model versus board','The model loads all four sections into SRAM at 0x20000000 and above. On the non-W Pico 2, code/constants commonly reside in memory-mapped external 4 MiB QSPI Flash (0x10000000), while mutable data lives in SRAM (0x20000000). The actual SDK section headers and segment addresses after a physical build show where it placed them; the model does not emulate XIP or Flash.'],
    ['What to inspect','The C attribute explicitly places readonly_word in .rodata in both toolchains. The exact model linker script is below. After Build & run inspect the real section table and SRAM words. The assembly helper uses la and lw to read the linked constant. After a physical candidate build compare the actual SDK linker script and section addresses.']],
  'memory-layout':[
    ['Why initialize memory?','C globals have defined startup values. A normal flash image contains initial .data bytes for writable SRAM; startup copies them to their runtime destination and clears BSS. BSS needs memory but not an initial byte payload.'],
    ['What the model actually does','The ELF loader copies the file-backed LOAD segment bytes into SRAM and zero-fills the remaining memory before the first observed instruction. This is not executed SDK startup. Use Build & step to inspect actual initialized and zeroed SRAM before main, then Run more to see the update. The entry and current word values below are independent actual reads. The assembly companion loads the initialized word using its linked symbol; the C code updates the BSS word.'],
    ['Physical counterpart','The real SDK-linked ELF has its own flash load addresses and SRAM runtime addresses. The model never executes that startup; the candidate uses the SDK runtime on the board.']],
  'uf2-transfer':[
    ['ELF versus UF2','An ELF executable holds linked code/data, entry and tool metadata. UF2 is a transfer container of fixed 512-byte blocks carrying target addresses, payload and family information, not a CPU instruction format. The SDK-linked ELF—not the SRAM-only model ELF—is packaged into a real RISC-V RP2350 candidate.'],
    ['Offline physical workflow','Prepare offline use once while connected, and prepare a host with a local serial terminal. Build physical candidate UF2, inspect its actual block facts and download it. Save existing firmware/data, disconnect USB, hold BOOTSEL while reconnecting, release when the RP2350 volume mounts, copy the matching .uf2, wait for eject/reboot, then open the serial port. Expected starter return 8 (edit 12). Actual board result remains NOT TESTED; a successful file build or transfer alone is not execution evidence.'],
    ['Transfer is not boot','BOOTSEL is ROM USB programming mode. After transfer/reboot the ROM normally boots the selected flash image; SDK startup calls the program. These are separate events. Do not copy the model ELF.']],
  'led-c':[
    ['From instructions to a peripheral','The CPU executes store instructions to memory-mapped SIO, not ordinary RAM. The pad and mux must connect GPIO25; output enable allows the latch to drive the pin. The non-wireless Pico 2 onboard LED is on GP25, not the Pico 2 W wireless LED.'],
    ['Compare assembly and C','First experiment with the linked assembly GPIO mux/pad lesson: its sw instructions configure the same registers and set the same latch. Then return here, compile the C volatile stores, inspect the generated store instructions and compare the modeled GPIO25 latch and LED. The optional simpler SIO-only baseline assumes mux/pads prepared.']]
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
  host.hidden=!foundationIds.has(id)&&!compare;if(host.hidden)return;
  for(const [heading,body] of texts[id]??[]){
    host.append(el('h3',heading),el('p',body));
    if(id==='boot-first'&&heading.startsWith('Physical boot'))host.append(bootDiagram());
  }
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
    if(flags&2)sections.push({name,address:w(p+12),size:w(p+20),type:type===8?'NOBITS':'File-backed'});
  }
  const loads=[];for(let i=0;i<pn;i++){const p=ph+i*ps;if(w(p)===1)loads.push({vma:w(p+8),lma:w(p+12),fileBytes:w(p+16),memoryBytes:w(p+20)});}
  return {entry:w(24),sections,loads};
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
  const table=el('pre','Allocated section      SRAM/Flash VMA   bytes    storage\n'+f.sections.map(s=>s.name.padEnd(23)+hex(s.address)+'   '+String(s.size).padStart(6)+'   '+s.type).join('\n')+'\n\nLOAD segments\n'+f.loads.map(s=>'VMA '+hex(s.vma)+' · LMA '+hex(s.lma)+' · file '+s.fileBytes+' B · memory '+s.memoryBytes+' B').join('\n'));table.tabIndex=0;host.append(table);
  if(physical){
    const u=uf2Facts(data.firmware);host.append(el('p',u.blocks+' UF2 blocks × 512 bytes; family tag(s) '+u.families.map(hex).join(', ')+'; payload size(s) '+u.payloads.join(', ')+' bytes'+(u.firstFlash===null?'':'; first / last flash block target '+hex(u.firstFlash)+' / '+hex(u.lastFlash))+'. These are actual file bytes, not evidence of transfer or execution.'));
    const details=el('details',''),summary=el('summary','Inspect the exact SDK linker script');const pre=el('pre',data.linkerScript);pre.tabIndex=0;details.append(summary,pre);host.append(details);
  }else host.append(link('Inspect full disassembly and download actual objects','#artifact-panel'));
}
