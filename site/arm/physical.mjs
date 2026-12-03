import {withFinalNewline} from '../shared/tool-source.mjs';
import {pico2Uf2} from '../vendor/pico2/uf2.js';
// Preserve the actual lesson body and edited instructions; on the connected
// target replace only model hold/setup with an ABI-compatible return and SDK main.
export function physicalArmSource(source){
  if(!source.trim()||new TextEncoder().encode(source).length>65536)throw Error('Enter between 1 and 65536 bytes of assembly.');
  if(!/^\s*main:\s*(?:@.*)?$/m.test(source)||!/^\s*\.global\s+main\s*(?:@.*)?$/m.test(source))
    throw Error('Physical profile requires the starter main declaration.');
  const holds=[...source.matchAll(/^\s*hold:\s*b\s+hold\s*(?:@.*)?$/gm)];
  if(holds.length!==1)throw Error('Physical profile requires exactly one starter hold: b hold loop for the return adapter.');
  let body=source.replace(/\bmain\b/g,'lab_main')
    .replace(/^\s*lab_main:\s*(?:@.*)?$/m,'lab_main:\n    push {r4,lr} @ preserve caller return and 8-byte stack alignment')
    .replace(/^\s*hold:\s*b\s+hold\s*(?:@.*)?$/m,'hold: pop {r4,pc} @ physical return instead of model hold\n.size lab_main, .-lab_main');
  // SDK supplies the actual secure ARM boot/startup. Report the result of
  // running the learner's machine code; never substitute the expected answer.
  return '@ SDK-backed physical entry: non-wireless Pico 2, ARM Secure.\n'+body+`
.syntax unified
.cpu cortex-m33
.thumb
.text
.global main
.type main,%function
.thumb_func
main:
    push {r4,r5,r6,lr}
    bl stdio_init_all
    bl lab_main
    mov r4,r0
    ldr r5,=serial_line
    movs r2,#9
    movs r6,#28
1:  lsrs r3,r4,r6
    ands r3,r3,#15
    cmp r3,#9
    bhi 2f
    adds r3,#48
    b 3f
2:  adds r3,#87
3:  strb r3,[r5,r2]
    adds r2,#1
    subs r6,#4
    cmp r2,#17
    bne 1b
4:  mov r0,r5
    movs r1,#0
    mvns r1,r1
    movs r2,#1
    movs r3,#1
    bl stdio_put_string
    movw r0,#1000
    bl sleep_ms
    b 4b
.size main, .-main
.ltorg
.data
.align 2
serial_line: .asciz "result=0x00000000"
`;
}
export async function buildPhysicalArm(source,factories,bytes){
  const fullSource=withFinalNewline(physicalArmSource(source));
  let diagnostics='',inspection='';
  const log=line=>{if(diagnostics.length<32000)diagnostics+=line+'\n';};
  const opts={noInitialRun:true,print:log,printErr:log};
  try{
    const a=await factories.as({...opts,wasmBinary:bytes.as});
    a.FS.writeFile('physical.s',fullSource);
    if(a.callMain(['-mcpu=cortex-m33','-mthumb','physical.s','-o','physical.o']))throw Error('ARM physical assembly failed.');
    const object=Uint8Array.from(a.FS.readFile('physical.o'));
    const l=await factories.ld({...opts,wasmBinary:bytes.ld});
    l.FS.writeFile('physical.o',object);l.FS.writeFile('runtime.o',new Uint8Array(bytes.runtime));l.FS.writeFile('runtime.ld',bytes.script);
    if(l.callMain(['-marmelf','--gc-sections','-z','max-page-size=4096','--no-warn-rwx-segments','--require-defined=main','-T','runtime.ld','physical.o','runtime.o','-o','physical.elf']))throw Error('ARM physical SDK link failed.');
    const elf=Uint8Array.from(l.FS.readFile('physical.elf'));
    if(elf.length>256*1024)throw Error('Physical ELF exceeds 256 KiB.');
    const firmware=pico2Uf2(elf,{architecture:'arm'});
    const dump=line=>{if(inspection.length<65536)inspection+=line+'\n';};
    const o=await factories.objdump({noInitialRun:true,wasmBinary:bytes.objdump,print:dump,printErr:log});
    o.FS.writeFile('physical.elf',elf);
    if(o.callMain(['-h','--disassemble=lab_main','physical.elf']))throw Error('ARM physical disassembly failed.');
    return {elf,object,firmware,fullSource,inspection,diagnostics};
  }catch(e){throw Error(diagnostics.trim()||String(e.message||e));}
}
