import {clockResetLesson} from './clock-reset.mjs';
import {bootLessons,sectionsLesson,uf2Lesson} from './foundations.mjs';
export const gpioSetup=`#define REG(a) (*(volatile unsigned *)(a))
#define RESET_CLR 0x40023000u
#define IO 0x40028000u
#define PADS 0x40038000u
#define SIO 0xd0000000u
#define LED (1u << 25)

static void init_pin(unsigned pin, unsigned output) {
    REG(RESET_CLR) = 0x240;
    REG(IO + 4 + 8 * pin) = 5;
    REG(PADS + 4 + 4 * pin) = 0x56;
    if (output) REG(SIO + 0x38) = 1u << pin;
    else REG(SIO + 0x40) = 1u << pin;
}
`;
export const early=[
  ...bootLessons,
  {id:'c-return',module:1,title:'Compiling, assembling and linking firmware',outcome:'Inspect actual C and assembly objects, the linked ELF and generated ADD instructions; compare the two real results.',
    explanation:'The model startup stub calls main and parks at a loop. The RV32 ABI returns an integer in a0; no operating system or flash boot is involved.',
    source:`extern int add_asm(int a, int b);
volatile int assembly_sum;
int add(int a, int b) { return a + b; }
int main(void) {
    assembly_sum = add_asm(21, 21);
    return add(21, 21);
}`,
    assembly:`.text
.globl add_asm
add_asm:
    add a0, a0, a1
    ret
`,
    challenge:{from:'add(21, 21)',to:'add(21, 9)',task:'Change the second argument to 9. Observe 30 in a0.',expect:{result:30}},expect:{result:42}},
  sectionsLesson,
  {id:'memory-layout',module:1,title:'Initialising .data and .bss',outcome:'Explain the difference between .data and .bss in the linked ELF.',
    explanation:'A file-backed initialized value and a zero-filled uninitialized global live in SRAM. Inspect section headers, then compare the returned sum.',
    source:`volatile unsigned initialized = 12;
volatile unsigned zeroed;
extern unsigned load_initialized(void);
int main(void) {
    zeroed += 5;
    return load_initialized() + zeroed;
}`,
    assembly:`.text
.globl load_initialized
load_initialized:
    la t0, initialized
    lw a0, 0(t0)
    ret
`,
    challenge:{from:'zeroed += 5',to:'zeroed += 8',task:'Change the increment to 8; observe the sum 20.',expect:{result:20}},expect:{result:17}},
  uf2Lesson,
  {id:'abi-mixed',module:1,title:'Call assembly from C',outcome:'Pass two ILP32 integer arguments in a0/a1 and return through a0.',
    explanation:'GNU as builds the companion function; TinyCC builds the caller. The linker resolves the relocation. No source-to-instruction mapping is fabricated.',
    source:`extern int difference(int a, int b);
int main(void) { return difference(52, 10); }`,
    assembly:`.text
.globl difference
difference:
    sub a0, a0, a1
    ret
`,
    challenge:{from:'difference(52, 10)',to:'difference(52, 20)',task:'Change the second argument to 20 and observe 32.',expect:{result:32}},expect:{result:42}},
  {id:'compare-loop',module:1,title:'Equivalent counted loop in C and Thumb',outcome:'Compare integer arithmetic, condition branches, code size and the return register with the separate ARM exercise.',
    explanation:'The same sum is computed by a real compiled RV32 C program and a Thumb assembly example. Compare disassembly, not physical timing.',
    source:`int main(void){
    unsigned n=5,sum=0;
    while(n){sum+=n;n--;}
    return sum;
}`,challenge:{from:'n=5',to:'n=4',task:'Sum through 4; compare 10 with the ARM equivalent.',expect:{result:10}},expect:{result:15}},
  {id:'compare-memory',module:1,title:'Equivalent writable SRAM word',outcome:'Contrast a compiler-generated load/add/store sequence with the ARM literal-load example.',
    explanation:'The same initial word and final stored value occur in both model-entry ELFs. Volatile prevents the C compiler from replacing the observable memory accesses with a constant.',
    source:`volatile unsigned value=35;
int main(void){
    value+=7;
    return value;
}`,challenge:{from:'value=35',to:'value=23',task:'Change the initial SRAM word to 23; compare a0=30 with r0=30.',expect:{result:30}},expect:{result:42}},
  clockResetLesson,
  {id:'led-c',module:2,title:'Lighting the onboard LED',outcome:'Configure mux and pad before writing SIO.',
    explanation:'The volatile stores execute through the bus. The latch and enabled output together drive the virtual LED only when the pin is connected.',
    source:gpioSetup+`int main(void) {
    init_pin(25, 1);
    REG(SIO + 0x18) = LED;
    return 0;
}`,
    challenge:{from:'REG(SIO + 0x18) = LED;',to:'REG(SIO + 0x20) = LED;',task:'Use OUT_CLR rather than OUT_SET. The LED should stay off.',expect:{led:false}},expect:{led:true}},
  {id:'pad-isolation',module:2,title:'Separate the latch from the physical pin',outcome:'Predict why an isolated pad cannot drive an LED.',
    explanation:'ISO disconnects the digital pad in this model. The SIO output latch remains set but the pin is not driven. Voltage and current are not simulated.',
    source:gpioSetup+`int main(void) {
    init_pin(25, 1);
    REG(SIO + 0x18) = LED;
    REG(PADS + 4 + 4 * 25) = 0x156;
    return 0;
}`,
    challenge:{from:'= 0x156;',to:'= 0x56;',task:'Clear ISO. Keep the SIO latch high and observe the LED on.',expect:{led:true,out:33554432}},expect:{led:false,out:33554432}},
  {id:'button-c',module:2,title:'Read a digital input',outcome:'Read a GPIO input bit, mask it and drive an output.',
    explanation:'Set the virtual GPIO3 level before building or before running. IE and isolation determine whether the digitized value reaches GPIO_IN.',
    input:true,source:gpioSetup+`int main(void) {
    init_pin(3, 0);
    init_pin(25, 1);
    unsigned v = REG(SIO + 4) & 8;
    if (v) REG(SIO + 0x18) = LED;
    else REG(SIO + 0x20) = LED;
    return v != 0;
}`,
    challenge:{from:'if (v)',to:'if (!v)',task:'Invert the condition while GPIO3 is high. The LED is off.',expect:{led:false,result:1}},expect:{led:true,result:1},inputLevel:true},
  {id:'counter',module:2,title:'A four-bit GPIO counter',outcome:'Separate a small binary value from unrelated output bits.',
    explanation:'The output register is a 32-bit latch. SET and CLR change selected bits; the returned latch is an observation, not a scripted count.',
    source:gpioSetup+`int main(void) {
    unsigned i;
    for (i=0; i<4; ++i) init_pin(i, 1);
    for (i=0; i<6; ++i) {
        REG(SIO + 0x20) = 15;
        REG(SIO + 0x18) = i;
    }
    return REG(SIO + 0x10) & 15;
}`,
    challenge:{from:'i<6',to:'i<10',task:'Count through 9 instead of 5; inspect the low four output bits.',expect:{result:9,out:9}},expect:{result:5,out:5}},
  {id:'traffic-state',module:2,title:'Traffic light state machine',outcome:'Represent three mutually exclusive output states.',
    explanation:'Three GPIO latches model red, amber and green. A transition table chooses one bit at a time. No physical traffic controller or electrical timing is claimed.',
    source:gpioSetup+`int main(void) {
    unsigned states[] = {1,2,4,2};
    unsigned i;
    for (i=0;i<3;i++) init_pin(i,1);
    for (i=0;i<3;i++) {
        REG(SIO + 0x20) = 7;
        REG(SIO + 0x18) = states[i];
    }
    return REG(SIO + 0x10) & 7;
}`,
    challenge:{from:'i<3;i++) {',to:'i<4;i++) {',task:'Execute the fourth transition; amber is the final latch.',expect:{result:2,out:2}},expect:{result:4,out:4}},
  {id:'timer-c',module:3,title:'Poll an explicitly modeled timer',outcome:'Use unsigned subtraction to compare elapsed timer ticks.',
    explanation:'The raw timer advances once per executed instruction after release. These are modeled ticks, NOT RP2350 microseconds. Step and inspect the actual reads and writes.',
    source:gpioSetup+`#define TIMER_LO 0x400b0028u
int main(void) {
    init_pin(25,1);
    REG(RESET_CLR) = 0x800000;
    unsigned start = REG(TIMER_LO);
    while ((unsigned)(REG(TIMER_LO)-start) < 64) {}
    REG(SIO + 0x18) = LED;
    return 64;
}`,
    challenge:{from:'REG(SIO + 0x18) = LED;',to:'REG(SIO + 0x20) = LED;',task:'Clear the latch after the wait; the LED is off.',expect:{result:64,led:false}},expect:{result:64,led:true}},
  {id:'debounce-fixture',module:3,title:'Debounce a sampled button',outcome:'Require consecutive equal samples before changing the logical state.',
    explanation:'This firmware algorithm consumes a synthetic sequence in SRAM rather than electrical contact timing. It counts stable transitions; the data is a deterministic test fixture.',
    source:`int main(void) {
    unsigned samples[] = {0,1,0,1,1,1,0,1,0,0,0};
    unsigned stable=0, candidate=0, count=0, changes=0, i;
    for(i=0;i<11;i++) {
        if(samples[i]!=candidate){candidate=samples[i];count=0;}
        if(count<3)count++;
        if(count==3 && stable!=candidate){stable=candidate;changes++;}
    }
    return changes;
}`,
    challenge:{from:'if(count==3 &&',to:'if(count==1 &&',task:'Accept after one sample instead of three; observe six transitions.',expect:{result:6}},expect:{result:2}},
];
