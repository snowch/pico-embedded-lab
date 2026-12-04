import {exceptionLesson} from './machine-exception.mjs';
import {gpioSetup} from './early.mjs';
export const dmaSetup=`#define REG(a) (*(volatile unsigned *)(a))
#define DMA 0x50000000u
static void copy(unsigned *src,unsigned *dst,unsigned count) {
    REG(0x40023000u)=4;
    REG(DMA)= (unsigned)src;
    REG(DMA+4)= (unsigned)dst;
    REG(DMA+8)=count;
    REG(DMA+12)=0x7e0059; // EN, size=word, increment both, permanent request
    while(REG(DMA+12)&0x4000000){}
}
`;
const pioSetup=`#define REG(a) (*(volatile unsigned *)(a))
#define PIO 0x50200000u
static void pio_init(unsigned out_pin,unsigned in_pin) {
    REG(0x40023000u)=0xa40; // release IO, pads and PIO0
    REG(0x40028000u+4+out_pin*8)=6;
    REG(0x40038000u+4+out_pin*4)=0x56;
    REG(0x40028000u+4+in_pin*8)=5;
    REG(0x40038000u+4+in_pin*4)=0x56;
    REG(PIO)=0;
    unsigned i;
    for(i=0;i<PIO_LEN;i++)REG(PIO+0x48+4*i)=pio_program[i];
    REG(PIO+0xcc)=(PIO_WRAP<<12)|(PIO_WRAP_TARGET<<7);
    REG(PIO+0xdc)=(1u<<26)|(1u<<20)|(in_pin<<15)|(out_pin<<5)|out_pin;
}
`;
const dualStub=`.text
.globl _core1_start
_core1_start:
    call core1_main
1: j 1b
`;
const timerAsm=`.text
.option norvc
.globl timer_setup
timer_setup:
    la t0, timer_handler
    csrw mtvec,t0
    li t0,0xd0000000
    lw t1,0x1b0(t0)
    add t1,t1,a0
    li t2,-1
    sw t2,0x1b8(t0)
    sw zero,0x1bc(t0)
    sw t1,0x1b8(t0)
    li t1,128
    csrs mie,t1
    csrsi mstatus,8
    ret
.align 2
timer_handler:
    addi sp,sp,-16
    sw t0,0(sp)
    sw t1,4(sp)
    sw t2,8(sp)
    li t0,0xd0000000
    li t1,-1
    sw t1,0x1b8(t0)
    sw t1,0x1bc(t0)
    la t0, fired
    lw t1,0(t0)
    addi t1,t1,1
    sw t1,0(t0)
    lw t2,8(sp)
    lw t1,4(sp)
    lw t0,0(sp)
    addi sp,sp,16
    mret
`;
export const advanced=[
{id:'machine-timer-irq',module:3,title:'Handle a machine timer interrupt',outcome:'Set a trap vector, enable MIE/MTIE, acknowledge the comparator and return with MRET.',explanation:'This explicit machine-timer profile permits only the qualified timer CSRs/trap; the separate machine-ECALL lesson handles a synchronous exception. SIO mtime advances in modeled ticks; the real RP2350 IRQ controller, clock and physical interrupt latency remain unqualified.',machine:{machineTimer:true},assembly:timerAsm,source:`volatile unsigned fired;
extern void timer_setup(unsigned delta);
int main(void){
    timer_setup(100);
    while(!fired){}
    return fired;
}`,challenge:{from:'return fired;',to:'return fired+1;',task:'Return the observed interrupt count plus one; actual trap count remains one.',expect:{result:2,traps:1}},expect:{result:1,traps:1}},
exceptionLesson,
{id:'dma-copy',module:8,title:'Copy words with a DMA channel',outcome:'Program source, destination, count and CTRL_TRIG; poll BUSY.',explanation:'Channel 0 moves one aligned SRAM transfer per modeled instruction tick. This is unpaced normal DMA, not real bus timing or DREQ.',source:dmaSetup+`unsigned src[4]={3,7,11,13},dst[4];
int main(void){
    copy(src,dst,4);
    return dst[0]+dst[1]+dst[2]+dst[3];
}`,challenge:{from:'copy(src,dst,4)',to:'copy(src,dst,3)',task:'Copy only three words. Observe sum 21 and transferred count 3.',expect:{result:21,dmaCount:3}},expect:{result:34,dmaCount:4}},
{id:'dma-fill',module:8,title:'Build a DMA fill with a fixed source',outcome:'Distinguish a fixed source from an incrementing destination.',explanation:'A word at a single SRAM address is replicated by actual DMA reads and writes. This is not a hardware performance comparison.',source:`#define REG(a) (*(volatile unsigned *)(a))
unsigned sample=9, dst[4];
int main(void){
    REG(0x40023000u)=4;
    REG(0x50000000u)=(unsigned)&sample;
    REG(0x50000004u)=(unsigned)dst;
    REG(0x50000008u)=4;
    REG(0x5000000cu)=0x7e0049; // fixed read, increment write
    while(REG(0x5000000cu)&0x4000000){}
    return dst[0]+dst[3];
}`,challenge:{from:'sample=9',to:'sample=13',task:'Fill with 13; observe both endpoints and sum 26.',expect:{result:26,dmaCount:4}},expect:{result:18,dmaCount:4}},
{id:'dma-capture',module:8,title:'Transfer a sampled waveform buffer',outcome:'Move a synthetic sample array, then compute its peak-to-peak span.',explanation:'Samples are a fixture already in SRAM, not ADC FIFO or paced DREQ. DMA actually copies the buffer, CPU code calculates a span.',source:dmaSetup+`unsigned samples[]={1,5,9,3,6,2},capture[6];
int main(void){
    unsigned i,hi=0,lo=4095;
    copy(samples,capture,6);
    for(i=0;i<6;i++){if(capture[i]>hi)hi=capture[i];if(capture[i]<lo)lo=capture[i];}
    return hi-lo;
}`,challenge:{from:'1,5,9,3,6,2',to:'1,5,12,3,6,2',task:'Change the fixture peak to 12; span becomes 11.',expect:{result:11,dmaCount:6}},expect:{result:8,dmaCount:6}},
{id:'pio-wave',module:9,title:'Assemble and run a PIO waveform',outcome:'Load actual pioasm words into PIO instruction memory and observe transitions independent of the CPU.',explanation:'The Pico SDK pioasm produces real 16-bit opcodes; SM0 advances in modeled ticks with SET, wrap and delay. The waveform is digital functional state, not cycle-accurate RP2350 timing.',pio:`.program wave
set pindirs, 1
.wrap_target
set pins, 1 [3]
set pins, 0 [3]
.wrap
`,source:pioSetup+`int main(void){
    pio_init(25,3);
    REG(PIO)=1; // SM0 enable
    return PIO_LEN;
}`,challenge:{target:'pio',from:'set pins, 1 [3]',to:'set pins, 0 [3]',task:'Edit the actual PIO source to set low in both phases; observe no pin transitions.',expect:{result:3,pioToggled:false}},expect:{result:3,pioToggled:true}},
{id:'pio-fifo',module:9,title:'Send data through the PIO TX FIFO',outcome:'A blocking PULL consumes a CPU-provided word; OUT shifts it onto a pin.',explanation:'CPU writes an actual TX FIFO register. SM0 pulls and shifts one bit, then stalls waiting for another word. This is functional FIFO behavior, not a wire protocol.',pio:`.program fifo
set pindirs, 1
.wrap_target
pull block
out pins, 1
.wrap
`,source:pioSetup+`int main(void){
    pio_init(25,3);
    REG(PIO+0x10)=1;
    REG(PIO)=1;
    return PIO_LEN;
}`,challenge:{from:'REG(PIO+0x10)=1;',to:'REG(PIO+0x10)=0;',task:'Feed zero through TX FIFO; LED remains low.',expect:{result:3,led:false}},expect:{result:3,led:true}},
{id:'pio-input',module:9,title:'Capture one digital bit with PIO',outcome:'Shift input into ISR and PUSH a word to the RX FIFO.',explanation:'GPIO3 is an ideal input fixture. SM0 executes IN PINS and PUSH; CPU receives actual RX FIFO contents. No signal sampling rate is claimed.',pio:`.program capture
.wrap_target
in pins, 1
push block
.wrap
`,input:true,inputLevel:true,source:pioSetup+`int main(void){
    pio_init(25,3);
    REG(PIO+0xd0)=0; // shift input left
    REG(PIO)=1;
    while(!(REG(PIO+0xc)&0xf0)){}
    unsigned bit=REG(PIO+0x20);
    REG(PIO)=0;
    return bit;
}`,challenge:{from:'return bit;',to:'return bit+1;',task:'Return the captured bit plus one; with GPIO3 high it becomes 2.',expect:{result:2}},expect:{result:1}},
{id:'pio-capture',module:9,title:'Capture a digital waveform with PIO and SRAM',outcome:'Trigger real PIO input samples through TX/RX FIFOs, store 32 samples and count transitions in the captured waveform.',explanation:'The code holds an actual GP15 digital output across each PIO token/IN/PUSH handshake. The explicit ideal same-board loopback supplies GP3; each bit is read from the RX FIFO and stored in SRAM. The chart shows sample index, not measured time or a free-running logic analyser.',digitalCapture:true,fixture:{captureLoopback:true},machine:{inspectWords:[{name:'capture_meta',count:4},{name:'capture_bits',count:32}]},budget:100000,pio:`.program capture
.wrap_target
pull block
in pins, 1
push block
.wrap
`,source:`#define REG(a) (*(volatile unsigned *)(a))
#define PIO 0x50200000u
#define SIO 0xd0000000u
#define DRIVE (1u<<15)
#define INPUT (1u<<3)
#define LIMIT 2048
enum { COUNT, EDGES, MISMATCH, STATUS };
volatile unsigned capture_meta[4],capture_bits[32];

static unsigned setup(void){
    unsigned i;
    REG(0x40022000u)=0x800; // reset PIO0, including SM0/FIFOs
    REG(0x40023000u)=0xa40; // release IO, PADS, PIO0
    for(i=0;i<LIMIT&&(REG(0x40020008u)&0xa40)!=0xa40;i++){}
    if((REG(0x40020008u)&0xa40)!=0xa40)return 0;
    REG(SIO+0x40)=DRIVE|INPUT;
    REG(SIO+0x20)=DRIVE;
    REG(0x40028000u+4+8*15)=5; // GP15 SIO output
    REG(0x40028000u+4+8*3)=6;  // GP3 PIO0 passive input
    REG(0x40038000u+4+4*15)=0x56;
    REG(0x40038000u+4+4*3)=0xd6; // IE, pull-down, output disabled
    REG(SIO+0x38)=DRIVE;
    for(i=0;i<PIO_LEN;i++)REG(PIO+0x48+4*i)=pio_program[i];
    REG(PIO+0xc8)=0x10000;
    REG(PIO+0xcc)=(PIO_WRAP<<12)|(PIO_WRAP_TARGET<<7);
    REG(PIO+0xd0)=0; // left shift, manual PUSH/PULL
    REG(PIO+0xdc)=3u<<15; // IN_BASE GP3
    REG(PIO)=1;
    return 1;
}
int main(void){
    unsigned i,level,word,polls,runLength=4;
    volatile unsigned settle;
    for(i=0;i<4;i++)capture_meta[i]=0;
    for(i=0;i<32;i++)capture_bits[i]=0;
    if(!runLength||runLength>32){capture_meta[STATUS]=4;return 0xffffffffu;}
    if(!setup()){capture_meta[STATUS]=3;return 0xffffffffu;}
    for(i=0;i<32;i++){
        level=(i/runLength)&1;
        if(level)REG(SIO+0x18)=DRIVE;else REG(SIO+0x20)=DRIVE;
        // Hold the output before and during the token/response exchange.
        for(settle=0;settle<16;settle++){}
        for(polls=0;polls<LIMIT&&(REG(PIO+4)&0x10000);polls++){}
        if(REG(PIO+4)&0x10000)goto timeout;
        REG(PIO+0x10)=1; // PULL unblocks exactly one sample
        for(polls=0;polls<LIMIT&&!(REG(PIO+0xc)&0xf0);polls++){}
        if(!(REG(PIO+0xc)&0xf0))goto timeout;
        word=REG(PIO+0x20); // actual PIO RX word, not output level
        if(word>1)goto timeout;
        capture_bits[i]=word;
        if(i&&capture_bits[i-1]!=word)capture_meta[EDGES]++;
        if(word!=level)capture_meta[MISMATCH]++;
        capture_meta[COUNT]=i+1;
    }
    REG(PIO)=0;REG(SIO+0x20)=DRIVE;
    capture_meta[STATUS]=capture_meta[MISMATCH]?2:1;
    return capture_meta[EDGES];
timeout:
    REG(PIO)=0;REG(SIO+0x20)=DRIVE;
    capture_meta[STATUS]=3;
    return 0xffffffffu;
}`,challenge:{from:'runLength=4',to:'runLength=2',task:'Hold each level for two samples instead of four. Observe 15 transitions in the actual captured 32-bit sequence.',expect:{result:15,captureCount:32,captureEdges:15,captureMismatch:0,captureStatus:1}},expect:{result:7,captureCount:32,captureEdges:7,captureMismatch:0,captureStatus:1}},
{id:'multicore-mailbox',module:10,title:'A two-hart producer and consumer',outcome:'Share SRAM and signal completion with a volatile flag.',explanation:'Two actual Hazard3 CPU instances execute alternately against one SRAM and bus. The second starts at a named model-entry symbol, not the RP2350 boot/FIFO launch. This deterministic interleaving is not a hardware memory-ordering guarantee.',machine:{dual:true},assembly:dualStub,source:`volatile unsigned data,ready;
void core1_main(void){
    data=42;
    ready=1;
}
int main(void){
    while(!ready){}
    return data;
}`,challenge:{from:'data=42',to:'data=77',task:'Change the producer output to 77; consumer sees it through shared SRAM.',expect:{result:77,dual:true}},expect:{result:42,dual:true}},
{id:'multicore-atomic',module:10,title:'Atomic shared counter',outcome:'Use AMOADD.W to update a shared word from both harts.',explanation:'An assembly function executes an actual word AMO. The model alternates harts, and reservation invalidation is conservative. This is not a native memory consistency or contention benchmark.',machine:{dual:true},assembly:dualStub+`.globl increment
increment:
    li t0,1
    amoadd.w a1,t0,(a0)
    ret
`,source:`volatile unsigned count,done;
extern void increment(volatile unsigned *);
void core1_main(void){
    unsigned i;
    for(i=0;i<8;i++)increment(&count);
    done=1;
}
int main(void){
    unsigned i;
    for(i=0;i<10;i++)increment(&count);
    while(!done){}
    return count;
}`,challenge:{from:'i<10',to:'i<12',task:'Do 12 main-hart increments plus 8 peer increments; total 20.',expect:{result:20,dual:true}},expect:{result:18,dual:true}},
{id:'multicore-reduce',module:10,title:'Partition and combine work',outcome:'Compute two partial sums, then reduce after the peer signals completion.',explanation:'Each executing hart owns a disjoint result, shares read-only input and communicates via a flag. No true physical speedup measurement or bus-matrix timing is implied.',machine:{dual:true},assembly:dualStub,source:`unsigned values[]={1,2,3,4,5,6,7,8};
volatile unsigned second,done;
void core1_main(void){
    unsigned i,s=0;
    for(i=4;i<8;i++)s+=values[i];
    second=s;done=1;
}
int main(void){
    unsigned i,s=0;
    for(i=0;i<4;i++)s+=values[i];
    while(!done){}
    return s+second;
}`,challenge:{from:'1,2,3,4,5,6,7,8',to:'1,2,3,4,5,6,7,18',task:'Change the peer partition; reduced result becomes 46.',expect:{result:46,dual:true}},expect:{result:36,dual:true}},
{id:'cooperative-ticks',module:11,title:'A cooperative scheduler',outcome:'Dispatch periodic tasks without blocking every other task.',explanation:'A deterministic logical tick fixture exercises scheduler policy. No RTOS context switch or actual deadline timing is asserted.',source:`int main(void){
    unsigned ticks,fast=0,slow=0;
    for(ticks=1;ticks<=12;ticks++){
        if(ticks%2==0)fast++;
        if(ticks%3==0)slow++;
    }
    return fast*10+slow;
}`,challenge:{from:'ticks%3==0',to:'ticks%4==0',task:'Run the slow task every four ticks; observe 6 fast and 3 slow dispatches.',expect:{result:63}},expect:{result:64}},
{id:'deadline-budget',module:11,title:'Track missed deadlines',outcome:'Compare synthetic task finish times with deadlines.',explanation:'A supplied job-duration trace tests scheduler accounting. This exercises real compiled firmware calculations, not measured processor timing.',source:`unsigned durations[]={2,6,3,5};
int main(void){
    unsigned i,missed=0;
    for(i=0;i<4;i++)if(durations[i]>4)missed++;
    return missed;
}`,challenge:{from:'durations[i]>4',to:'durations[i]>5',task:'Increase the deadline to 5; only one job is late.',expect:{result:1}},expect:{result:2}},
{id:'runtime-state',module:11,title:'Cooperative finite-state task',outcome:'Keep progress across scheduler invocations.',explanation:'A small task progresses through INIT, SAMPLE and SAVE one scheduler turn at a time. It is an algorithmic fixture, not RTOS execution.',source:`int main(void){
    unsigned state=0,cycles=0,tick;
    for(tick=0;tick<9;tick++){
        if(state==2){cycles++;state=0;}
        else state++;
    }
    return cycles;
}`,challenge:{from:'tick<9',to:'tick<6',task:'Run six scheduler turns; two records are completed.',expect:{result:2}},expect:{result:3}},
{id:'fixed-point-filter',module:12,title:'Integer moving average',outcome:'Accumulate a bounded sensor window and divide by count.',explanation:'The data is an illustrative digital sample fixture, not measured audio or ADC. Inspect actual generated MUL/DIV or compiler alternatives.',source:`unsigned samples[]={8,12,16,20};
int main(void){
    unsigned i,total=0;
    for(i=0;i<4;i++)total+=samples[i];
    return total/4;
}`,challenge:{from:'8,12,16,20',to:'8,12,16,24',task:'Raise the fourth sample to 24; average becomes 15.',expect:{result:15}},expect:{result:14}},
{id:'mixed-kernel',module:12,title:'Compare C and assembly kernels',outcome:'Call an assembly multiply-accumulate helper through the ABI.',explanation:'Inspect actual machine instructions, not a claim that hand-written assembly is faster. Here we compare correctness only; modeled instruction counts are not physical timing.',assembly:`.globl mac
mac:
    mul a0,a0,a1
    add a0,a0,a2
    ret
`,source:`extern unsigned mac(unsigned,unsigned,unsigned);
int main(void){
    unsigned c=7*9+3;
    unsigned a=mac(7,9,3);
    return c==a;
}`,challenge:{from:'mac(7,9,3)',to:'mac(7,9,4)',task:'Give the assembly helper a different third operand; equality fails.',expect:{result:0}},expect:{result:1}},
{id:'audio-table',module:12,title:'Generate a quantized audio period',outcome:'Use a periodic lookup table and count positive sample values.',explanation:'An integer waveform table represents sample amplitudes. No physical audio output, sample clock or acoustic measurement is claimed.',source:`int wave[]={0,3,6,3,0,-3,-6,-3};
int main(void){
    unsigned i,n=0;
    for(i=0;i<8;i++)if(wave[i]>0)n++;
    return n;
}`,challenge:{from:'wave[i]>0',to:'wave[i]>=0',task:'Count nonnegative samples, including both zeros; result 5.',expect:{result:5}},expect:{result:3}},
];
