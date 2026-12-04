// The first lab is real assembly at the model ELF entry, not a ROM trace.
// The physical adapter preserves the two instructions as an ABI-callable
// routine after the genuine SDK boot; no custom bootloader is installed.
export const bootFirstSource=`.text
.option norvc
.globl _start
_start:
    addi a0, zero, 7
    addi a0, a0, 5
hold:
    j hold
`;
export const bootStackSource=`int main(void) {
    volatile unsigned local = 21;
    return local + 3;
}`;
export const bootLessons=[
  {id:'boot-first',module:0,language:'assembly',title:'From reset to the first instruction',
    outcome:'Use Build & step to pause at the first instruction. Predict what it will write to register a0, then choose Step to check.',
    explanation:'RP2350 begins in on-chip ROM. On an ordinary Pico 2 boot the ROM locates a suitable image in external flash and transfers control to its declared entry; the SDK then performs startup. BOOTSEL is a separate ROM USB transfer path. The model starts directly at the ELF entry in SRAM, not at reset. It never runs ROM or accesses flash.',
    source:bootFirstSource,machine:{prepareStack:false,inspectStartup:true},expect:{result:12},
    challenge:{from:'addi a0, zero, 7',to:'addi a0, zero, 9',task:'Change the first immediate to nine; predict the first and final register values.',expect:{result:14}}},
  {id:'boot-stack',module:0,title:'Preparing the stack and calling main()',
    outcome:'Observe an actual startup instruction initialize sp, then a call to main and return through a0.',
    explanation:'The model starts with sp=0 for this exercise. The prepared assembly initializes a valid 16-byte-aligned top-of-SRAM stack, calls C main and parks at hold. The volatile local uses stack storage. Physical SDK startup provides its own stack and calls a serial wrapper, not this model stub.',
    source:bootStackSource,machine:{prepareStack:false,inspectStartup:true},expect:{result:24},
    challenge:{from:'local = 21',to:'local = 29',task:'Change the local value to 29; predict the returned sum.',expect:{result:32}}}
];
export const sectionsLesson={id:'sections-layout',module:1,title:'Program sections, Flash and SRAM',
  outcome:'Locate .text, .rodata, .data and .bss in real section headers; distinguish storage addresses and runtime addresses.',
  explanation:'The model linker places all sections in SRAM. The physical SDK linker stores code and read-only data in mapped flash, with initialized data copied to SRAM and BSS cleared there. The assembly helper loads an actual constant from its linked address.',
  source:`const unsigned readonly_word __attribute__((section(".rodata"))) = 9;
volatile unsigned initialized = 12;
volatile unsigned zeroed;
extern unsigned read_word(void);
int main(void) {
    zeroed = read_word();
    return initialized + zeroed;
}`,
  assembly:`.text
.globl read_word
read_word:
    la t0, readonly_word
    lw a0, 0(t0)
    ret
`,
  expect:{result:21},challenge:{from:'= 9;',to:'= 15;',task:'Edit the read-only initializer; rebuild to change the linked constant.',expect:{result:27}}};
export const uf2Lesson={id:'uf2-transfer',module:1,title:'Understanding and transferring UF2 firmware',
  outcome:'Distinguish an ELF executable from a family-tagged UF2 transfer file; build both targets without claiming board execution.',
  explanation:'ELF contains linked sections, entry and symbols for tools. UF2 packages the loadable bytes in address-bearing 512-byte blocks for BOOTSEL transfer; it is not an instruction set or a substitute for startup. Only the physical SDK-linked candidate is flashable.',
  source:`extern unsigned add_marker(unsigned);
int main(void) {
    return add_marker(7);
}`,
  assembly:`.text
.globl add_marker
add_marker:
    addi a0, a0, 1
    ret
`,expect:{result:8},
  challenge:{from:'add_marker(7)',to:'add_marker(11)',task:'Change the marker input and compare the actual returned value and new physical UF2.',expect:{result:12}}};

// The physical SDK already owns reset/entry and stack. Preserve the actual
// learner instructions; adapt only the explicit model-only entry/hold labels.
// Reject unsupported modifications instead of silently discarding them.
export function physicalBootFirst(source){
  const entry='.globl _start\n_start:',hold='hold:\n    j hold';
  if(source.split(entry).length!==2||source.split(hold).length!==2)
    throw Error('Keep the model _start declaration and final hold loop intact for the physical SDK adapter; edit the instructions between them.');
  return source.replace(entry,'.globl boot_first\nboot_first:').replace(hold,'    ret');
}
export const bootFirstPhysicalC='extern int boot_first(void);\nint main(void) { return boot_first(); }';
