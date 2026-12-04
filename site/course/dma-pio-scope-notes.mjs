// Exact original C, assembly and PIO starter excerpts; the model supplies observations.
export const dmaPioScopeNotes={
  'dma-copy':{
    snippets:[
      ['source','REG(DMA)= (unsigned)src;\n    REG(DMA+4)= (unsigned)dst;\n    REG(DMA+8)=count;','Direct memory access (DMA) moves data using bus accesses after CPU configuration. Program channel 0 with the actual source and destination SRAM addresses and transfer count. This example transfers 32-bit words, not individual bytes.'],
      ['source','REG(DMA+12)=0x7e0059; // EN, size=word, increment both, permanent request\n    while(REG(DMA+12)&0x4000000){}','Enable DMA with word size, increment both addresses after each word, and use the permanent request (no peripheral pacing). Poll BUSY (bit 26) until the transfer finishes.'],
      ['source','copy(src,dst,4);\n    return dst[0]+dst[1]+dst[2]+dst[3];','The CPU sums the actual destination words after completion. The destination array starts zeroed, so an untransferred fourth slot remains zero.']
    ],
    prediction:'Predict Source words, Destination words, DMA transfers, Remaining count and Returned sum. Build & run, then edit only the transfer count to three. Which slot remains zero? These are model memory accesses, not a hardware throughput measurement.'
  },
  'dma-fill':{
    snippets:[
      ['source','REG(0x50000000u)=(unsigned)&sample;\n    REG(0x50000004u)=(unsigned)dst;','The ampersand obtains the address of one SRAM word, sample. The array name dst supplies the destination address. DMA reads the word at the source address, not the numerical address itself as data.'],
      ['source','REG(0x50000008u)=4;\n    REG(0x5000000cu)=0x7e0049; // fixed read, increment write','Set a count of four words. Compared with the preceding copy example, bit 4 (read increment) is clear; the source stays fixed while the write address advances. Wait for BUSY to clear before reading the filled array.'],
      ['source','return dst[0]+dst[3];','Return the sum of the first and final destination slots. Inspect all four words to check that the middle slots were filled as well.']
    ],
    prediction:'Predict Actual destination words, DMA transfers and Returned endpoint sum for sample 9. Build & run, then change only sample to 13. Compare the four actual SRAM words; no transfer speed or physical bus timing is measured.'
  },
  'dma-capture':{
    snippets:[
      ['source','unsigned samples[]={1,5,9,3,6,2},capture[6];','The source values already exist in SRAM. They are synthetic samples, not readings taken by an ADC. The destination has space for six words.'],
      ['source','copy(samples,capture,6);','Use the earlier increment-both-addresses DMA helper to copy all six words, then wait for BUSY to clear.'],
      ['source','for(i=0;i<6;i++){if(capture[i]>hi)hi=capture[i];if(capture[i]<lo)lo=capture[i];}\n    return hi-lo;','Scan each actual copied value, updating maximum hi and minimum lo. Their difference is the span, not the maximum alone.']
    ],
    prediction:'Predict Actual captured words, DMA transfers and Span returned. Build & run; edit the source peak from 9 to 12 and predict again. This is memory-to-memory DMA, not acquisition in time.'
  },
  'pio-wave':{
    snippets:[
      ['source','for(i=0;i<PIO_LEN;i++)REG(PIO+0x48+4*i)=pio_program[i];','The real PIO assembler supplies instruction words and constants from the separate PIO source. The C loop writes those instruction words into PIO0 instruction memory.'],
      ['source','REG(PIO+0xcc)=(PIO_WRAP<<12)|(PIO_WRAP_TARGET<<7);','Set state machine 0 wrap end and wrap target from assembler-generated instruction positions. Wrap lets it repeat the specified instruction range without a CPU branch.'],
      ['pio','set pindirs, 1\n.wrap_target\nset pins, 1 [3]\nset pins, 0 [3]\n.wrap','PIO (programmable I/O) is a small independent instruction engine. Set the configured output direction once, then alternate the pin value. Each [3] is an instruction delay of three additional PIO cycles in the encoding. The directives define the wrap range, not extra executed instructions.'],
      ['source','REG(PIO)=1; // SM0 enable\n    return PIO_LEN;','Enable state machine 0. The C return is the number of assembled program words, not the number of PIO instructions executed while the model runs.']
    ],
    prediction:'Predict whether PIO executed steps and PIO pin transitions will be nonzero, and the Assembled program length returned. Build & run, then change only the high SET instruction in the PIO editor to set low. Compare the modeled pin waveform and transition count. No physical frequency or cycle accuracy is established.'
  },
  'pio-fifo':{
    snippets:[
      ['source','REG(PIO+0x10)=1;\n    REG(PIO)=1;','Write one word to state machine 0 transmit FIFO (first-in, first-out queue), then enable the state machine. The CPU supplies data rather than directly toggling the pin.'],
      ['pio','pull block\nout pins, 1','PULL transfers a TX FIFO word into the output shift register (OSR); block means wait if the queue is empty. OUT shifts one bit from that register to the configured output pin. Wrap returns to the next blocking PULL.']
    ],
    prediction:'Predict Remaining TX FIFO words, Modeled LED state and whether PIO executed steps will be nonzero. Build & run; change the CPU FIFO write to zero for the challenge. Why can the LED change even though the PIO program is unchanged? This is functional model FIFO and pin behavior.'
  },
  'pio-input':{
    snippets:[
      ['source','REG(PIO+0xd0)=0; // shift input left\n    REG(PIO)=1;','Configure shift direction and enable the state machine. The starter prepared the input base at GPIO3. Choose an ideal model input level, not a physical switch waveform.'],
      ['pio','in pins, 1\npush block','IN shifts one input bit into the input shift register (ISR here means input shift register, not interrupt service routine). PUSH transfers the word into the receive FIFO, waiting if full.'],
      ['source','while(!(REG(PIO+0xc)&0xf0)){}\n    unsigned bit=REG(PIO+0x20);\n    REG(PIO)=0;','Poll the nonzero RX0 FIFO level field, read one actual word and disable the state machine. Additional queued words may remain because the model schedules PIO while the CPU executes.']
    ],
    prediction:'Select Low in Virtual GPIO3 level, predict Modeled GPIO3 input, Returned captured word and RX FIFO level (may contain additional words). Build & run, then select High and rebuild. Keep High for the challenge and add one only to the C return. Does the actual input change? No physical sample rate or waveform is measured.'
  },
  'pio-capture':{
    snippets:[
      ['pio','pull block\nin pins, 1\npush block','Wait for a TX token, sample the configured input GPIO into ISR, and push the actual result into RX. The machine does not copy the C stimulus variable.'],
      ['source','level=(i/runLength)&1;\n        if(level)REG(SIO+0x18)=DRIVE;else REG(SIO+0x20)=DRIVE;','Hold each actual SIO output level for runLength token exchanges. The virtual link is from the configured GP15 output pad to GP3; the physical candidate requires the resistor link.'],
      ['source','REG(PIO+0x10)=1; // PULL unblocks exactly one sample','Send the token after the output has settled for bounded CPU instructions. Poll RX with a bound; sample index is not a measured interval.'],
      ['source','word=REG(PIO+0x20); // actual PIO RX word, not output level','Read the word from actual RX FIFO. Store it in SRAM; compare adjacent captured bits to count transitions and compare with the stimulus only to detect mismatches.']
    ],
    prediction:'Predict Captured sample count, Captured transitions, Stimulus mismatches, Capture status and Returned edge count or sentinel for four samples per level. Build & run to view the actual waveform. Change the run length to two; compare 7 versus 15 transitions. The plot shows sample index, never calibrated physical time.'
  },
  'multicore-mailbox':{
    snippets:[
      ['assembly','_core1_start:\n    call core1_main\n1: j 1b','In this model harness the second hart (hardware thread) starts at a separately linked assembly entry and calls its C function. The final local-label jump holds that hart after it returns. Physical SDK core launch is a different path.'],
      ['source','data=42;\n    ready=1;','Core 1 publishes the shared SRAM data word and then the ready flag. The volatile declarations require actual memory accesses rather than allowing the compiler to cache the value.'],
      ['source','while(!ready){}\n    return data;','Core 0 waits for ready, then reads the actual shared word. This simple deterministic model handshake is not a general hardware memory-ordering guarantee: volatile alone is not a synchronization primitive.']
    ],
    prediction:'Predict Actual shared data, Actual ready flag, Returned data and whether Core 1 executed instructions is greater than zero. Build & run, then change the producer value to 77. Inspect the actual named SRAM words. This does not qualify physical ordering or startup.'
  },
  'multicore-atomic':{
    snippets:[
      ['source','for(i=0;i<8;i++)increment(&count);\n    done=1;','Core 1 calls the assembly increment routine eight times with the address of the shared counter, then publishes completion.'],
      ['assembly','li t0,1\n    amoadd.w a1,t0,(a0)\n    ret','a0 contains the address. AMOADD.W atomically reads the old 32-bit word into a1 and writes the old value plus t0 (one) back to that address. An indivisible read-modify-write differs from a separate load, add and store that could lose increments when interleaved.'],
      ['source','for(i=0;i<10;i++)increment(&count);\n    while(!done){}\n    return count;','Main adds ten increments and waits for the peer to finish before reading count. The model uses deterministic instruction interleaving; the simple flag protocol does not itself establish general physical ordering.']
    ],
    prediction:'Predict Actual shared counter, Actual completion flag, Returned count and whether Core 1 executed instructions is positive. Build & run, then increase only the main bound from 10 to 12. No physical contention, throughput or memory ordering is qualified.'
  },
  'multicore-reduce':{
    snippets:[
      ['source','for(i=4;i<8;i++)s+=values[i];\n    second=s;done=1;','The peer sums indices 4 through 7, stores its partial sum in shared SRAM and publishes done. The model executes the separate linked core1 entry; physical firmware uses SDK launch.'],
      ['source','for(i=0;i<4;i++)s+=values[i];\n    while(!done){}\n    return s+second;','Main sums indices 0 through 3 without overlap, waits for the peer, then combines the two partial sums (a reduction). The simple volatile handshake is an educational model protocol, not a general physical synchronization guarantee.']
    ],
    prediction:'Predict Actual peer partial sum, Actual completion flag, Combined returned sum and whether Core 1 executed instructions is positive. Build & run, then change the last array value from 8 to 18. Which partition changes? No physical parallel speedup is measured.'
  },
  'scope-buffer':{
    snippets:[
      ['source','for(i=0;i<4;i++)samples[i]=sample(i);','Read four different ADC channels once each. Their array indices represent channels, not times along one waveform. The values are ideal fixture counts, not measured voltages.'],
      ['source','copy(samples,capture,4);','Copy those four sampled words to a second SRAM array through DMA, using the increment-both-addresses helper. The DMA transfers memory, not a paced ADC FIFO stream.'],
      ['source','if(x>hi)hi=x;\n        if(x<lo)lo=x;','Scan the actual destination for highest and lowest codes. The returned hi-lo expresses a span across channels, not the peak-to-peak of one acquired waveform.']
    ],
    prediction:'Predict DMA word transfers and the Returned ADC quantity (counts) from the highest minus lowest channel. Build & run; change only the return to hi and compare. The next two labs sample one input repeatedly in time.'
  },
  'scope-poll':{
    snippets:[
      ['source','#define COUNT 32\n#define INTERVAL 250 // model ticks / nominal hardware microseconds','COUNT is the number of requested samples; INTERVAL is the nominal spacing in this model’s instruction ticks. The bounds check limits acquisition to the allocated capacity and supported intervals. Model ticks are not measured microseconds.'],
      ['source','while((unsigned)(TICK-start)<i*INTERVAL){}\n        REG(ADC)=5; // START_ONCE','Wait until the timer’s unsigned elapsed count reaches the next scheduled sample position, start one ADC0 conversion and poll READY. The timeout rejects an incomplete capture.'],
      ['source','SAMPLE(i)=REG(ADC+4)&4095;\n        TIME(i)=TICK-start; // read TIMER0 after conversion','Store each actual 12-bit reading and the actual relative timer read after conversion in bounded SRAM. The plot uses this data; it is not a drawing of the input generator.'],
      ['source','scope_capture[0]=COUNT; // publish only complete captures\n    return hi-lo;','After the min/max and first crossing scan, publish the count only when the capture is complete. The return is peak-to-peak span in counts; trigger position comes from comparing successive captured samples.']
    ],
    prediction:'Choose the square Synthetic time-varying input and predict Captured samples, Programmed interval (model ticks), Returned span in counts and whether a rising crossing is found. Build & run; inspect the actual capture plot and timer-derived position. Try steady DC then restore square. Double INTERVAL to 500 for the challenge: compare the plotted window, not physical sample rate.'
  },
  'scope-dma':{
    snippets:[
      ['source','REG(ADC+8)=0x01000009; // FIFO enable, DREQ enable, threshold one\n    // 48 MHz ADC clock: nominal period = 1 + DIV integer field.\n    REG(ADC+0x10)=(INTERVAL*48-1)<<8;','Enable the ADC FIFO and its DMA request (DREQ) when at least one conversion is queued. Program the nominal ADC divider for the requested interval; this model implements functional pacing, not calibrated clock timing.'],
      ['source','REG(DMA)=ADC+0x0c; // fixed FIFO source\n    REG(DMA+4)=(unsigned)&SAMPLE(0);\n    REG(DMA+8)=COUNT;\n    REG(DMA+12)=(48u<<17)|0x49; // ADC DREQ, word, write increment, EN','DMA channel 0 repeatedly reads the fixed FIFO register and writes successive SRAM sample addresses, one word per ADC request. The CPU starts continuous conversion, waits for BUSY to clear, stops ADC and checks overflow/underflow.'],
      ['source','for(i=0;i<COUNT;i++)TIME(i)=i*INTERVAL; // nominal, not per-sample measurement','DMA copies sample words, not timer reads. These timestamps are nominal positions rather than measured per-sample times.'],
      ['source','if(FALLING ? (prev>=THRESHOLD && v<THRESHOLD)\n                       : (prev<THRESHOLD && v>=THRESHOLD))trigger=i;','Find the first threshold crossing by comparing adjacent captured values. A rising crossing goes from below to at/above the threshold; a falling crossing is the reverse. The initial sentinel stays unchanged if none is found.']
    ],
    prediction:'Predict DMA word transfers, Captured samples, Returned span in counts and whether a crossing at 2000 is found on the square fixture. Build & run and inspect the SRAM plot; raise THRESHOLD to 3900 for the challenge. Prediction: does the actual span change or only the trigger? No crossing is a valid outcome. DMA timestamps are nominal; no physical scope calibration is established.'
  }
};
