import {withFinalNewline} from './shared/tool-source.mjs';
// Assemble and link an RV32I ELF using the real GNU toolchain. No source interpretation.
export const script = `ENTRY(main)
MEMORY { RAM (rwx) : ORIGIN = 0x20000000, LENGTH = 520K }
SECTIONS {
  .text : { *(.text .text.*) } > RAM
  .rodata : { *(.rodata .rodata.*) } > RAM
  .data : { *(.data .data.*) } > RAM
  .bss : { *(.bss .bss.*) *(COMMON) } > RAM
}`;

export async function assemble(source, factories, bytes, {isa="rv32i"}={}) {
  if(!["rv32i","rv32imac"].includes(isa))throw Error("Unsupported build ISA");
  if (!source.trim() || new TextEncoder().encode(source).length > 65536)
    throw Error('Enter between 1 and 65536 bytes of assembly.');
  let diagnostics = '';
  const log = line => { if (diagnostics.length < 16000) diagnostics += line + '\n'; };
  const opts = {noInitialRun:true, print:log, printErr:log};
  try {
    const a = await factories.as({...opts, wasmBinary:bytes.as});
    const assembledSource=withFinalNewline(source);
    a.FS.writeFile('program.s', assembledSource);
    if (a.callMain(['-march='+isa,'-mabi=ilp32','-mno-relax','program.s','-o','program.o']))
      throw Error('Assembly failed');
    const l = await factories.ld({...opts, wasmBinary:bytes.ld});
    l.FS.writeFile('program.o',a.FS.readFile('program.o'));
    l.FS.writeFile('model.ld',script);
    if (l.callMain(['-melf32lriscv','--no-relax','--require-defined=main','-T','model.ld','program.o','-o','program.elf']))
      throw Error('Linking failed');
    return {elf:Uint8Array.from(l.FS.readFile('program.elf')),diagnostics,assembledSource};
  } catch (e) { throw Error(diagnostics.trim() || String(e.message || e)); }
}
