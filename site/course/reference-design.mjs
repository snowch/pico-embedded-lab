import {digitalStatuses} from './digital-capture.mjs';
// Authored reference designs for modules 1–3 and the scope sequence.
// The diagram explains relationships; observed values are read from the
// executing model, never inferred from an expected answer or fixture.
import {systemsDesigns} from './systems-design.mjs';
import {peripheralDesigns} from './peripheral-design.mjs';
const ref=(question,prepared,stages,why,metrics,extra={})=>({question,prepared,stages,why,metrics:metrics.map(([label,key,format])=>[label,key,format??(key==='result'?'u32':null)]),...extra});
export const referenceDesigns={...peripheralDesigns,...systemsDesigns,
  'boot-first':ref('Where does the first observed instruction come from?',
    'The browser assembles actual instructions and loads their program file into the model’s SRAM working memory. The PC is the program counter (next instruction address), not the reset address of a physical Pico.',
    ['Assembly source','Assemble → program file','Entry: PC','ADDI changes a0'],
    'Build & step observes the entry without executing. After one Step the actual first instruction, next PC and a0 are recorded; Run more reaches the explicit hold. The physical boot diagram above describes a separate path, not an executed trace.',
    [['Model ELF entry','entryPc'],['Current next PC','currentPc'],['First executed PC','firstPc'],['First instruction bits','firstWord'],['a0 after first instruction','firstA0'],['Current a0','result']],{beginner:true}),
  'boot-stack':ref('Why does a C function need a prepared stack and a return address?',
    'The model enters with sp=0. A real linked model startup instruction sets sp; the following call branches to C main.',
    ['ELF entry','Set stack pointer','call main → ra','Return a0 → hold'],
    'The lowest nonzero sp records the actual stack use during the modeled call. Inspect sp and ra at entry and after stepping or running. The SDK uses its own startup for physical firmware.',
    [['Entry sp','entrySp'],['Current sp','currentSp'],['Lowest observed nonzero sp','minSp'],['Current return address (ra)','returnAddress'],['Model first instruction','firstWord'],['Returned integer','result','u32']],{beginner:true}),
  'c-return':ref('How do C and assembly become one executable?',
    'The C compiler and assembler each produce an object: machine code that still needs linking. The linker combines them and assigns final addresses.',
    ['C → C object','Assembly → object','Link → ELF','CPU instructions → a0'],
    'Both integer additions execute. The assembly sum is read from an actual SRAM symbol; the C result is in a0. If an older saved draft lacks the new companion or symbol, it is unavailable rather than invented. The actual object files and disassembly are available below.',
    [['Assembly sum in SRAM','word:assembly_sum'],['Returned integer','result','i32']],{words:['assembly_sum'],beginner:true}),
  'sections-layout':ref('Where does the linker place code, constants and writable data?',
    'The C globals and the assembly helper load real linked symbols. Compare the actual model section table with the physical SDK candidate table.',
    ['.text instructions','.rodata constants','.data / .bss SRAM','Linked load + result'],
    'In the model every allocated section is placed in SRAM. Physical SDK flash addresses and SRAM runtime addresses are distinct. Actual ELF section and segment evidence is below; it does not imply execution from flash in the model.',
    [['Read-only word','word:readonly_word'],['Initialized SRAM word','word:initialized'],['Updated BSS word','word:zeroed'],['Returned sum','result']],{words:['readonly_word','initialized','zeroed'],beginner:true}),
  'uf2-transfer':ref('How is a physical transfer file different from a model executable?',
    'A small C caller invokes an assembly marker routine. Both targets execute or package real instructions; the physical build uses the SDK runtime.',
    ['C + assembly objects','Model ELF → model','Separate SDK ELF','UF2 → BOOTSEL transfer'],
    'The model return is actual execution. The candidate metadata comes from actual physical ELF and UF2 bytes. Neither file construction nor a successful model run is a board observation.',
    [['Returned marker','result']],{beginner:true}),
  'abi-mixed':ref('How can C call an assembly routine without knowing its implementation?',
    'The C caller passes 52 and 10; the separate assembly companion contains sub and ret. Both editors are part of the real build.',
    ['C caller','a0, a1: arguments','Assembly: sub a0, a0, a1','a0: return'],
    'The linker resolves the named difference function. At the call boundary a0/a1 hold the arguments. After ret, a0 is the result; the final a1 value is not evidence of the original argument.',
    [['Returned difference','result','i32']],{beginner:true}),
  'memory-layout':ref('What is the difference between a file-backed initialized word and BSS?',
    'The model ELF loader prepares initialized=12 and zeroed=0 before the first instruction. Build & step and compare the entry words with the current words after Run more.',
    ['ELF file / memory bytes','Loader: copy / zero','SRAM entry words','Executed add → return'],
    'The loader copies file-backed bytes and zero-fills BSS. The two named SRAM words are inspected from the actual ELF symbol locations after execution. Check the GNU section headers independently.',
    [['Initialized word before execution','entryWord:initialized'],['BSS word before execution','entryWord:zeroed'],['Initialized SRAM word','word:initialized'],['Zeroed SRAM word after update','word:zeroed'],['Returned sum','result']],{words:['initialized','zeroed'],beginner:true}),
  'compare-loop':ref('Does a counted C loop produce the same sum as the separate Thumb program?',
    'The starter begins at n=5 and adds n before decrementing it. Open the ARM comparison separately; do not compare simulated speed.',
    ['n and sum','Add n; decrement n','Branch if n ≠ 0','a0: sum'],
    'The generated instructions execute the branch until the count reaches zero. The model instruction budget is not real elapsed time; compare actual disassembly and final return values.',
    [['Returned sum','result'],['Executed model instructions (including hold loop)','steps']],{beginner:true}),
  'compare-memory':ref('What happens to the actual writable SRAM word when it is incremented?',
    'The volatile global starts at 35; the starter adds seven. Compare the separate Thumb exercise and its load/store sequence.',
    ['ELF word value','Load → add 7 → store','SRAM updated','a0: same value'],
    'Volatile keeps observable accesses in the source. The reported SRAM word is read at its ELF symbol address, rather than reconstructed from the return register.',
    [['Actual SRAM value','word:value'],['Returned a0','result']],{words:['value'],beginner:true}),
  'clock-reset':ref('Why does a peripheral reset restore its registers without resetting every clock?','Use the unused GPOUT0 control, a 16.16 divider and a separate PWM reset. No GPIO mux or system-clock changes. Read actual registers into nine readback words and a completion flag in SRAM before restoring GPOUT0.', ['GPOUT0 source and divider','ENABLE → modeled ENABLED','PWM TOP → reset → release','Read back retained clock and TOP'], 'The generator status is immediate in the bounded model, not measured clock output. RESET_DONE follows release immediately here; real firmware uses bounded waits. Clock control and divider remain independent of the PWM reset.', [['GPOUT0 control while enabled','clockControl'],['Programmed 16.16 divider','clockDiv'],['Hardwired SELECTED','clockSelected'],['PWM TOP before reset','clockBeforeTop'],['PWM RESET_DONE while held','clockHeld'],['PWM RESET_DONE after release','clockReleased'],['PWM TOP after reset','clockResetTop'],['Divider retained after reset','clockRetained'],['GPOUT0 control after disable','clockDisabled'],['Returned divisor integer','result']],{trace:true,words:[{name:'clock_state',count:10}],beginner:true}),
  'led-c':ref('How does a CPU write turn on the onboard LED?',
    'The starter prepares GPIO25 as an output, then writes the output latch (stored pin state). The next lab examines the connection and isolation settings.',
    ['GPIO25 mux + pad','SIO OUT / OE','Modeled GPIO25 LED'],
    'A high latch alone is not a pin voltage. The functional model drives the LED only when the mux, pad and output-enable allow it; no actual voltage is measured.',
    [['GPIO25 function','pin25:mux'],['GPIO25 isolation','pin25:iso'],['SIO output latch','out'],['SIO output enable','oe'],['Modeled LED state','led']],{gpio:true,trace:true,beginner:true}),
  'pad-isolation':ref('Can an output latch be high while the pad is isolated?',
    'The starter enables GPIO25 and sets its latch; then it writes the ISO bit to disconnect the pad.',
    ['SIO latch high','Pad isolation switch','LED drive blocked'],
    'The latch holds its value regardless of isolation. The modeled pad gate is a separate state; compare the actual latch and LED before and after clearing ISO.',
    [['GPIO25 isolation','pin25:iso'],['SIO output latch','out'],['SIO output enable','oe'],['Modeled LED state','led']],{gpio:true,trace:true,beginner:true}),
  'button-c':ref('How does the selected input bit control a separate output?',
    'Choose the virtual GPIO3 level. The source configures the input, reads GPIO_IN & 8, and sets or clears GPIO25.',
    ['Virtual GPIO3','GPIO_IN bit 3','if (v)','GPIO25 output'],
    'The GPIO input is an ideal modeled digital level, not switch voltage or bounce. The branch consumes the actual input bit and the LED follows the resulting latch.',
    [['Model GPIO3 input','pin3:input'],['Returned input test','result'],['Modeled LED state','led']],{gpio:true,trace:true,beginner:true}),
  'counter':ref('Which output bits contain the final four-bit count?',
    'The loop clears the low four latch bits, then sets the current i value. It does not drive GPIO25.',
    ['Loop counter i','OUT_CLR / OUT_SET','GPIO0–3 latch bits'],
    'SET and CLR affect selected bits only. Inspect the low four bits of the actual SIO latch as binary and decimal. The optional external LEDs are not modeled as onboard LED25.',
    [['Low four latch bits','low4'],['Returned low-bit count','result'],['SIO output latch','out']],{latch:true,trace:true,beginner:true}),
  'traffic-state':ref('Why must each traffic state set one output bit instead of leaving the previous bit on?',
    'The state table contains red/amber/green masks; each transition clears the old low three bits before applying the next mask.',
    ['State table','Clear previous mask','Set next mask','GPIO0–2 latch'],
    'The named color is decoded from the actual low three latch bits, not a scripted animation. This is an educational state machine, not a physical traffic-control system.',
    [['Actual low-three mask','low3'],['Decoded modeled state','traffic'],['Returned mask','result']],{latch:true,trace:true,beginner:true}),
  'timer-c':ref('Does a timer threshold correspond exactly to the time until the next output write?',
    'TIMER0 advances on retired model instructions after release. The starter loops until unsigned elapsed ticks reach 64.',
    ['TIMER0 raw-low read','Elapsed subtraction','Wait ≥ 64','GPIO25 OUT write'],
    'The starter returns a fixed delay constant, not a measured duration. Compare the trace-derived interval between timer release and the latch write; instruction overhead can increase it. Model ticks are not microseconds.',
    [['Returned delay constant','result'],['Release → OUT write (model ticks)','timerTrace'],['Modeled LED state','led']],{gpio:true,trace:true,beginner:true}),
  'debounce-fixture':ref('How many state changes survive a requirement for consecutive identical samples?',
    'A synthetic sample array in SRAM contains bouncing transitions. The C algorithm accumulates a candidate run length and only accepts stable changes.',
    ['Synthetic sequence','Candidate + run count','Accept stable state','Count transitions'],
    'The final count is returned by the executed firmware. The sequence is a test fixture, not measured switch bounce or a real time duration.',
    [['Accepted transition count','result']],{beginner:true}),
  'machine-timer-irq':ref('What runs when the machine timer comparator fires?',
    'The assembly helper programs mtimecmp and enables machine timer interrupts. The C main waits until the ISR increments fired.',
    ['SIO mtime ≥ mtimecmp','Machine timer trap','Handler: acknowledge and count','MRET → main'],
    'The actual model trap trace records cause 0x80000007. The model uses instruction ticks; IRQ latency and external controller timing are not qualified. The physical candidate has a separate SDK-compatible vector adapter.',
    [['Machine trap count','traps'],['Last model trap cause','trapCause'],['Actual ISR count in SRAM','word:fired'],['Returned integer','result','i32']],{trace:true,words:['fired'],beginner:true}),
  'machine-ecall':ref('Why does ECALL enter a trap even when global interrupts are disabled?',
    'The assembly routine temporarily selects MIE, executes one actual 32-bit ECALL and records actual MCAUSE, MEPC and masked MSTATUS in SRAM. The handler accepts only the known cause and instruction address, advances MEPC by four, then MRET resumes.',
    ['Execute ECALL instruction','Machine trap: cause 11 / save PC','Handler: save MIE in MPIE, MEPC + 4','MRET → actual resumed PC'],
    'Unlike the timer interrupt, ECALL is synchronous and ignores MIE gating. The actual trap count and saved/resumed addresses are model observations. The physical SDK candidate uses its own vector slot; no OS, physical latency or broad privilege/exception controller is qualified.',
    [['Machine trap count','traps'],['Last model trap cause','trapCause'],['Actual handler count','exceptionCount'],['Saved ECALL PC','exceptionMepc'],['Handler MSTATUS (MPP/MPIE/MIE)','exceptionEntryStatus'],['Programmed return PC','exceptionTarget'],['Actual resumed PC','exceptionResumedPc'],['MIE before ECALL (mask)','exceptionBeforeMie'],['MSTATUS after MRET (mask)','exceptionAfterStatus'],['Resume delta (bytes)','exceptionResumeDelta'],['Actual resume count','exceptionResumes'],['Returned restored MIE bit','result']],{trace:true,words:[{name:'exception_state',count:10}],beginner:true}),
  'scope-buffer':ref('How is a spatial buffer of different ADC channels different from a waveform?',
    'The starter reads four different channels into SRAM, copies four words via DMA, then scans the copied buffer.',
    ['ADC0–3 values','SRAM source array','DMA copy','Span: max − min'],
    'DMA moves actual words. These are different channels, not samples in time; the next two labs build a one-input scope and plot a time-series.',
    [['DMA word transfers','dmaCount'],['Returned ADC quantity (counts)','result']],{trace:true,beginner:true}),
  'scope-poll':ref('What changes if a single ADC input is sampled less often?',
    'Choose a synthetic waveform. The compiled program waits on TIMER0, starts ADC0 conversions, and writes the sample and timestamp pairs to bounded SRAM.',
    ['Time-varying fixture','ADC0 conversion','TIMER0-paced CPU read','SRAM capture and plot'],
    'The waveform is drawn from actual captured SRAM, not the input generator. Longer sample intervals cover a wider duration with the same count but can miss transitions. Model ticks do not establish physical sample rate.',
    [['Returned span in counts','result'],['Captured samples','captureCount'],['Programmed interval (model ticks)','captureInterval']],{scope:true,beginner:true}),
  'scope-dma':ref('How does ADC FIFO pacing let DMA fill the waveform buffer without a per-sample CPU copy?',
    'Program ADC0 DIV and FIFO request threshold one; DMA channel 0 reads the fixed FIFO and writes successive SRAM addresses.',
    ['ADC0 continuous conversions','FIFO → DREQ_ADC','DMA channel 0','SRAM capture → trigger'],
    'The bus moves a word only when the ADC FIFO requests it. The CPU stops conversion and scans the actual samples after completion. DMA timestamps are nominal positions; no matching crossing is reported honestly.',
    [['DMA word transfers','dmaCount'],['Captured samples','captureCount'],['Returned span in counts','result']],{scope:true,trace:true,beginner:true})
};
export function referenceFor(id){return Object.hasOwn(referenceDesigns,id)?referenceDesigns[id]:null;}
const hex=n=>'0x'+(n>>>0).toString(16).padStart(8,'0');
export function formatScalar(raw,format='u32'){
  if(!Number.isInteger(raw))return '—';
  switch(format){
    case 'i32':return String(raw|0);
    case 'u32':return String(raw>>>0);
    case 'hex':return hex(raw);
    default:throw Error('Unknown scalar observation format '+format);
  }
}
function value(key,s,format){
  if(!s)return '—';const o=s.observed;
  if(key.startsWith('signedArray:')){const w=s.words?.[key.slice(12)];return w?JSON.stringify(w.values.map(x=>x|0)):'Symbol unavailable';}
  if(key.startsWith('array:')){const w=s.words?.[key.slice(6)];return w?JSON.stringify(w.values):'Symbol unavailable';}
  if(key.startsWith('entryWord:')){const w=s.entryWords?.[key.slice(10)];return w?String(w.value)+' @ '+hex(w.address):'Symbol unavailable';}
  if(key==='entryPc')return s.entry===undefined?'—':hex(s.entry);
  if(key==='currentPc')return hex(s.pc);
  if(key==='firstPc')return s.first?hex(s.first.pc):'Not executed';
  if(key==='firstWord')return s.first?hex(s.first.word):'Not executed';
  if(key==='firstA0')return s.first?String(s.first.a0):'Not executed';
  if(key==='entrySp')return hex(s.entrySp);
  if(key==='currentSp')return hex(s.reg[2]);
  if(key==='minSp')return s.minSp==null?'Not observed':hex(s.minSp);
  if(key==='returnAddress')return hex(s.reg[1]);
  if(key.startsWith('word:')){const w=s.words?.[key.slice(5)];return w?String(w.value)+' @ '+hex(w.address):'Symbol unavailable';}
  if(key==='pin25:mux')return s.pins?.[25]?.mux===5?'SIO (5)':String(s.pins?.[25]?.mux??'—');
  if(key==='pin25:iso')return s.pins?.[25]?.pad&0x100?'Isolated':'ISO clear';
  if(key==='pin3:input')return s.pins?.[3]?.input?'High':'Low';
  if(key==='led')return o.led?'On':'Off';
  if(key==='out'||key==='oe')return hex(o[key]);
  if(key==='low4')return '0b'+(o.out&15).toString(2).padStart(4,'0');
  if(key==='low3')return '0b'+(o.out&7).toString(2).padStart(3,'0');
  if(key==='traffic')return ({0:'None',1:'Red',2:'Amber',4:'Green'})[o.out&7]??'Multiple bits set';
  if(key==='pwmPeriod')return String(s.bus.devices.pwm[4].top+1);
  if(key==='pwmCompare')return String(s.bus.devices.pwm[4].cc>>>16);
  if(key==='pwmDuty')return (o.pwmDuty/10)+'%';
  if(key==='uartTx')return JSON.stringify(o.uartTx);
  if(key==='uartRxRemaining')return String(s.bus.devices.uart.rxRemaining);
  if(key==='captureStatus')return o.captureStatus===undefined?'Symbol unavailable':digitalStatuses[o.captureStatus]??String(o.captureStatus);
  if(['exceptionMepc','exceptionEntryStatus','exceptionTarget','exceptionResumedPc','exceptionAfterStatus','exceptionBeforeMie'].includes(key))return o[key]===undefined?'—':hex(o[key]);
  if(['clockControl','clockDiv','clockRetained','clockDisabled'].includes(key))return o[key]===undefined?'—':hex(o[key]);
  if(key==='displayOn')return o.displayOn?'On':'Off';
  if(key==='i2cAddress')return '0x'+s.bus.devices.i2c.tar.toString(16);
  if(key==='i2cAbort')return o.i2cAbort?'Yes':'No';
  if(key==='booleanResult')return o.result===1?'True (1)':o.result===0?'False (0)':'Other return value';
  if(key==='dmaRemaining')return String(s.bus.advanced.dma.count);
  if(key==='pioSteps')return String(s.bus.advanced.pio.steps);
  if(key==='pioTransitions')return String(s.bus.advanced.pio.transitions);
  if(key==='pioTxLevel')return String(s.bus.advanced.pio.tx.length);
  if(key==='pioRxLevel')return String(s.bus.advanced.pio.rx.length);
  if(key==='core1Steps')return String(s.core1Steps);
  if(key==='modemLog')return JSON.stringify(s.bus.devices.modem.commands);
  if(key==='stationStatus')return o.stationStatus===undefined?'Symbol unavailable':({0:'Not completed (0)',1:'Invalid synthetic fix (1)',2:'Storage mismatch (2)',3:'Attempts exhausted (3)',4:'Acknowledged (4)'}[o.stationStatus]??String(o.stationStatus));
  if(key==='telemetryLog')return JSON.stringify(s.bus.devices.modem.telemetry);
  if(key==='registered')return o.registered?'Registered':'Not registered';
  if(key==='armR1')return String(s.reg[1]>>>0);
  if(key==='armFlags')return hex(s.flags);
  if(key==='armSP')return hex(s.reg[13]);
  if(key==='armLR')return hex(s.reg[14]);
  if(key==='steps')return String(s.steps);
  if(key==='trapCause')return s.traps?.length?hex(s.traps.at(-1).cause):'None';
  if(key==='timerTrace'){
    const r=s.trace.find(t=>t.field==='reset'&&!(t.result&0x800000)),w=s.trace.find(t=>t.field==='out'&&r&&t.tick>=r.tick);
    return r&&w?String(w.tick-r.tick):'Not yet observed / trace unavailable';
  }
  if(key==='captureInterval')return s.scopeCapture?String(s.scopeCapture.interval):'No completed capture';
  if(key==='captureCount')return o.captureCount!==undefined?String(o.captureCount):s.scopeCapture?String(s.scopeCapture.count):'No completed capture';
  if(key==='result')return formatScalar(o.result,format??'u32');
  return o[key]===undefined?'—':String(o[key]);
}
export function referenceValues(design,snapshot){return design.metrics.map(([label,key,format])=>({label,value:value(key,snapshot,format)}));}
// Endpoint labels describe completed results only. A step or budget pause
// exposes current register/word state, never a completed comparison or return.
export function displayReferenceValues(design,snapshot){
  const partial=snapshot&&!(snapshot.returned??snapshot.pc===0x20000008);
  return design.metrics.map(([label,key,format])=>{
    if(partial&&(key.startsWith('clock')||key.startsWith('exception')))return {label,value:'—'};
    if(partial&&key==='booleanResult')return {label:'Comparison not yet complete',value:'—'};
    if(partial&&key==='result'&&!label.startsWith('Current '))label='Current result register (not completed)';
    else if(partial&&label.startsWith('Final '))label='Current '+label.slice(6);
    return {label,value:value(key,snapshot,format)};
  });
}

export function renderReferenceConcept(host,design){
  host.replaceChildren();host.hidden=!design;if(!design)return;
  const h=document.createElement('h3');h.textContent=design.question;host.append(h);
  const p=document.createElement('p');p.textContent=design.prepared;host.append(p);
  const flow=document.createElement('ol');flow.className='concept-flow';flow.setAttribute('aria-label','Concept signal or data path, not a hardware measurement');
  for(const stage of design.stages){const li=document.createElement('li');li.textContent=stage;flow.append(li);}
  host.append(flow);
  const action=document.createElement('p');action.textContent=design.beginner?'Read the starter guide below before predicting and running.':'Predict the outcome, then click Build & run. Inspect the observed fields below before attempting the challenge.';host.append(action);
}
// The snapshot is owned by a bounded worker or synchronous ARM run. Distinguish
// an in-flight request from its last paused snapshot, and never claim background execution.
export function referenceState(snapshot,phase='paused'){
  if(phase==='fault')return snapshot?'Execution stopped on a fault; showing the last available model state.':'Execution stopped on a fault; no valid model state.';
  if(phase==='building')return 'Compiling; no current model state.';
  if(phase==='executing')return snapshot?'Execution requested; showing the previous paused model state.':'Execution requested; waiting for the model state.';
  if(!snapshot)return 'Not built.';
  if(snapshot.returned??snapshot.pc===0x20000008)return 'Paused at the model hold loop.';
  if(snapshot.steps===0)return 'Paused at model entry; step or run to execute.';
  return 'Paused after '+snapshot.steps+' model instruction'+(snapshot.steps===1?'':'s')+'; step or run more to continue.';
}
export function renderReferenceResult(host,whyHost,design,snapshot,{phase='paused'}={}){
  host.replaceChildren();whyHost.replaceChildren();host.hidden=whyHost.hidden=!design;if(!design)return;
  const state=document.createElement('p');state.className='reference-state';
  state.textContent=referenceState(snapshot,phase);
  host.append(state);
  const list=document.createElement('dl');list.className='reference-metrics';
  for(const {label,value} of displayReferenceValues(design,snapshot)){const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;div.append(dt,dd);list.append(div);}
  host.append(list);
  const h=document.createElement('h3');h.textContent='What happened, and why?';
  const p=document.createElement('p');p.textContent=design.why;whyHost.append(h,p);
}
