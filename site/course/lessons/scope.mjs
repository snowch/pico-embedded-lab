// One input, a bounded timestamped capture, and firmware-side triggering.
// Both targets compile the same acquisition and measurement source.
export const scopeIds=new Set(['scope-poll','scope-dma']);
const common=`#define REG(a) (*(volatile unsigned *)(a))
#define ADC 0x400a0000u
#define DMA 0x50000000u
#define TICK REG(0x400b0028u)
#define COUNT 32
#define INTERVAL 250 // model ticks / nominal hardware microseconds
#define THRESHOLD 2000
#define FALLING 0    // 0 rising, 1 falling
#define CAPACITY 64
// Export contract: metadata followed by samples and relative timestamps.
volatile unsigned scope_capture[9+2*CAPACITY];
#define SAMPLE(i) scope_capture[9+(i)]
#define TIME(i) scope_capture[9+CAPACITY+(i)]
static unsigned summarize(unsigned mode,unsigned elapsed){
    unsigned i,lo=4095,hi=0,trigger=0xffffffffu;
    for(i=0;i<COUNT;i++){
        unsigned v=SAMPLE(i);
        if(v<lo)lo=v;
        if(v>hi)hi=v;
        if(i && trigger==0xffffffffu){
            unsigned prev=SAMPLE(i-1);
            if(FALLING ? (prev>=THRESHOLD && v<THRESHOLD)
                       : (prev<THRESHOLD && v>=THRESHOLD))trigger=i;
        }
    }
    scope_capture[1]=INTERVAL;
    scope_capture[2]=THRESHOLD;
    scope_capture[3]=FALLING;
    scope_capture[4]=trigger;
    scope_capture[5]=lo;
    scope_capture[6]=hi;
    scope_capture[7]=elapsed;
    scope_capture[8]=mode;
    scope_capture[0]=COUNT; // publish only complete captures
    return hi-lo;
}
`;
const guard=`    if(COUNT<2 || COUNT>CAPACITY || INTERVAL<100 || INTERVAL>1000 ||
       THRESHOLD>4095 || FALLING>1)return 0xffffffffu;
    REG(0x40023000u)=0x800001u; // release TIMER0 and ADC
    REG(ADC)=1; // ADC0, enabled
    unsigned readyStart=TICK;
    while(!(REG(ADC)&0x100)){if((unsigned)(TICK-readyStart)>10000)return 0xffffffffu;}
    unsigned i,start=TICK;
`;
const polling=common+`int main(void){
`+guard+`    for(i=0;i<COUNT;i++){
        while((unsigned)(TICK-start)<i*INTERVAL){}
        REG(ADC)=5; // START_ONCE
        unsigned deadline=TICK;
        while(!(REG(ADC)&0x100)){
            if((unsigned)(TICK-deadline)>10000)return 0xffffffffu;
        }
        SAMPLE(i)=REG(ADC+4)&4095;
        TIME(i)=TICK-start; // read TIMER0 after conversion
    }
    return summarize(0,TICK-start);
}
`;
const dma=common+`int main(void){
`+guard+`    REG(0x40023000u)=4; // release DMA
    REG(ADC+8)=0x01000009; // FIFO enable, DREQ enable, threshold one
    // 48 MHz ADC clock: nominal period = 1 + DIV integer field.
    REG(ADC+0x10)=(INTERVAL*48-1)<<8;
    REG(DMA)=ADC+0x0c; // fixed FIFO source
    REG(DMA+4)=(unsigned)&SAMPLE(0);
    REG(DMA+8)=COUNT;
    REG(DMA+12)=(48u<<17)|0x49; // ADC DREQ, word, write increment, EN
    start=TICK;
    REG(ADC)=9; // START_MANY
    while(REG(DMA+12)&0x4000000){
        if((unsigned)(TICK-start)>COUNT*INTERVAL+10000){
            REG(ADC)=1; REG(DMA+0x464)=1; // stop ADC and abort channel 0
            return 0xffffffffu;
        }
    }
    REG(ADC)=1; // stop issuing conversions
    unsigned elapsed=TICK-start;
    if(REG(ADC+8)&0xc00)return 0xffffffffu; // overflow / underflow
    for(i=0;i<COUNT;i++)TIME(i)=i*INTERVAL; // nominal, not per-sample measurement
    return summarize(1,elapsed);
}
`;
const shared={module:15,machine:{scope:true},scope:true,fixture:{scopeWave:'square'},budget:60000};
export const scopeLessons=[
 {...shared,id:'scope-poll',title:'Oscilloscope 1: capture one input with polling',
 outcome:'Acquire 32 samples on ADC0 at timer-spaced intervals, measure peak-to-peak, and find the first rising threshold crossing.',
 explanation:'Start with the scope-buffer prerequisite. The synthetic generator varies over model ticks, while firmware actually reads the ADC, waits on TIMER0 and writes samples and timestamps to SRAM. 12-bit ADC counts run from 0 to 4095. Changing the interval changes how much of the signal is visible; a slower rate can miss transitions. The model clock is not measured microseconds.',
 source:polling,challenge:{from:'#define INTERVAL 250',to:'#define INTERVAL 500',task:'Double INTERVAL to 500. Compare the wider time window and actual sampled trace; peak-to-peak stays 3000 on the square fixture.',expect:{result:3000,scopeInterval:500,scopeTriggered:true}},expect:{result:3000,scopeInterval:250,scopeTriggered:true}},
 {...shared,id:'scope-dma',title:'Oscilloscope 2: ADC FIFO, DMA and trigger',
 outcome:'Use ADC-paced DMA to acquire one complete waveform without a CPU copy per sample, then detect a trigger and measure the stored trace.',
 explanation:'ADC0 repeatedly converts at the programmed divider, the FIFO requests DMA via DREQ_ADC, channel 0 writes successive SRAM words, and the CPU scans the completed buffer. The timestamps are nominal sample positions, not measured per-sample times. Compare the CPU polling lesson. Trigger is a post-capture crossing marker; no matching crossing is shown as untriggered, not an invented event.',
 source:dma,challenge:{from:'#define THRESHOLD 2000',to:'#define THRESHOLD 3900',task:'Raise THRESHOLD to 3900, above the square fixture peak. Observe the same captured span and a no-trigger result. Try FALLING 1 or change INTERVAL afterwards.',expect:{result:3000,scopeInterval:250,scopeTriggered:false,dmaCount:32}},expect:{result:3000,scopeInterval:250,scopeTriggered:true,dmaCount:32}}
];
