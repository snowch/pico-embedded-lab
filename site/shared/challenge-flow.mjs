// Human learner prompts reviewed against the actual editable starters.
// Exact edit hints reuse the existing executable challenge metadata, not a
// second answer key. The grader still checks executed state.
const prompts={
  'boot-first':['Change the immediate in the first ADDI from 7 to 9; leave the entry and hold labels unchanged.','Use Build & step, then Step: predict a0 after first instruction and Current next PC. Run more and compare Current a0.'],
  'boot-stack':['Change the volatile local initializer from 21 to 29; keep the prepared startup intact.','Compare Entry sp, Current sp, Lowest observed nonzero sp, Current return address (ra), and Returned integer.'],
  'sections-layout':['Change readonly_word from 9 to 15 in the C editor; do not modify the assembly loader.','Inspect Read-only word, Updated BSS word and Returned sum. Compare actual .rodata and .bss section addresses.'],
  'uf2-transfer':['Call add_marker with 11 instead of 7; leave the assembly increment unchanged.','Predict Returned marker; Check challenge after running. Then separately Build physical candidate UF2 and inspect/download the new actual file.'],

  'c-return':['Change the second argument of add from 21 to 9.','Predict the sum; inspect Returned integer (a0) and compare Assembly sum in SRAM, which uses the unchanged assembly call.'],
  'abi-mixed':['In the C caller, pass 20 rather than 10 as the second argument to difference; leave the assembly companion unchanged.','Predict the subtraction; inspect Returned difference (a0).'],
  'memory-layout':['Increase the amount added to zeroed from 5 to 8.','Compare Initialized SRAM word, Zeroed SRAM word after update and Returned sum. Which word changes?'],
  'compare-loop':['Start the countdown at 4 instead of 5.','Predict the sum of 4 through 1; compare Returned sum with the Thumb exercise, not execution speed.'],
  'compare-memory':['Initialize the global value to 23 instead of 35.','Predict the value after adding seven; compare Actual SRAM value with Returned a0.'],
  'clock-reset':['Change divisor=4 to divisor=8, preserving the fractional half and the reset sequence.','Compare Programmed 16.16 divider, Divider retained after reset, PWM TOP after reset and Returned divisor integer.'],
  'led-c':['Use the SIO OUT_CLR alias (offset 0x20) instead of OUT_SET (0x18) in the final LED write; do not change OE.','Compare SIO output latch and Modeled LED state. Why is output enable alone insufficient?'],
  'pad-isolation':['In the GPIO25 pad write, clear the ISO bit (0x100) from 0x156, leaving 0x56.','Compare GPIO25 isolation, SIO output latch and Modeled LED state. Does clearing ISO alter the latch?'],
  'button-c':['With Virtual GPIO3 level set to High, negate the condition in if (v).','Compare Model GPIO3 input, Returned input test and Modeled LED state. Is the sampled input changed by negating the branch?'],
  'counter':['Change the loop upper bound from i<6 to i<10. The upper bound is exclusive.','Predict the final count; compare Low four latch bits (binary and decimal) and Returned low-bit count.'],
  'traffic-state':['Run the transition loop four times instead of three, without changing the state table.','Predict the final mask; compare Actual low-three mask and Decoded modeled state.'],
  'timer-c':['Replace the final LED OUT_SET write after the wait with OUT_CLR; keep the delay constant.','Compare Modeled LED state and Release → OUT write (model ticks). Does the returned delay constant change?'],
  'debounce-fixture':['Accept a candidate state after one equal sample instead of three by changing the count comparison.','Predict whether more or fewer changes survive; inspect Accepted transition count.'],
  'machine-ecall':['Change enable=0 to enable=1 in C; leave the known ECALL and handler companion unchanged.','Compare Machine trap count, Last model trap cause, Handler MSTATUS (MPP/MPIE/MIE) and Returned restored MIE bit.'],
  'machine-timer-irq':['In main, return fired plus one instead of fired; leave the ISR and assembly companion unchanged.','Compare Returned integer, Actual ISR count in SRAM and Machine trap count. Does changing the return expression create another interrupt?'],
  'adc-one-shot':['Call sample with channel 1 rather than channel 0.','Compare ADC conversion code and Returned code (12-bit counts); the channel-1 fixture is 3000.'],
  'adc-scale':['Change the reference multiplier from 3300 to 3000, leaving the ADC code at its starter value.','Predict the integer voltage estimate; compare ADC conversion code and Computed estimate (mV). This is arithmetic, not measured voltage.'],
  'photo-threshold':['With synthetic ADC input 2048, raise the comparison threshold from 2000 to 2500.','Predict Modeled LED state; compare ADC conversion code and Returned code.'],
  'temperature-fixed':['Change the illustrative slope multiplier from 2 to 3; keep the offset and synthetic ADC code unchanged.','Predict Illustrative result (tenths); this is not a calibrated temperature.'],
  'pwm-dimmer':['Keep TOP at 15 and change the compare argument from 4 to 12.','Predict Programmed duty given 16 period counts; compare Compare B (counts) and Returned integer percent.'],
  'pwm-period':['Change TOP from 31 to 15 while retaining compare 8.','Compare Programmed period (counts), Compare B (counts) and Programmed duty. Why does TOP + 1 matter?'],
  'servo-counts':['Change the requested compare count from 40 to 1; leave the clamp bounds untouched.','Predict which bound applies; compare Returned clamped count, Actual compare B and Programmed duty.'],
  'uart-terminal':['Replace the message string Pico with Lab.','Compare UART TX bytes and Returned character count; no live serial peripheral is connected.'],
  'uart-parser':['Inside the digit test, add one per valid digit instead of adding its numeric value.','Predict Returned sum or count; compare RX bytes remaining.'],
  'i2c-sensor':['Call read_sensor for register 1 rather than register 0.','Compare Returned byte and Completed modeled transactions. The fixture byte 0x80 equals 128 decimal.'],
  'i2c-nack':['Use the modeled sensor address 0x48 rather than 0x49 in i2c_init.','Compare Configured target, Transmit abort observed and Returned value.'],
  'i2c-display':['Change only barWidth=32 to barWidth=64 in the learner body.','Compare the logical OLED bar, Set RAM bits, GDDRAM bytes written and Returned transfer flag.'],
  'spi-read':['In the read command sequence, send address 2 instead of address 0; leave command byte 3 unchanged.','Compare Returned byte (decimal and hex) and Completed SPI transactions.'],
  'spi-log':['Change the data byte written in the SPI exchange from 42 to 99; leave the subsequent read unchanged.','Compare Readback byte and Completed SPI transactions. Why is a separate read useful?'],
  'ring-buffer':['Stop after five writes instead of six by changing the inclusive loop bound.','Predict the four Actual SRAM slots after wrapping and the Returned encoded value (ten times slot 0 plus slot 1).'],
  'fram-log':['Change commitNew=1 to commitNew=0; the new slot is written but not committed.','Compare FRAM bytes written, FRAM bytes read and Recovered sample or status.'],
  'logger-checksum':['In the record initializer, change data byte 10 to 11; do not update the checksum.','Predict Checksum comparison and Returned flag.'],
  'dma-copy':['Pass 3 instead of 4 as the word count to copy.','Compare Source words, Destination words, DMA transfers and Returned sum. What happens to the unused last destination?'],
  'dma-fill':['Change the initialized fill sample from 9 to 13.','Compare Actual destination words, DMA transfers and Returned endpoint sum.'],
  'dma-capture':['In the six-value fixture, raise the third sample from 9 to 12.','Predict Span returned (max minus min); compare Actual captured words and DMA transfers.'],
  'pio-wave':['In Editable PIO assembly (not the C setup), change the high set-pins phase to low, retaining its delay.','Compare PIO pin transitions, PIO executed steps and Assembled program length returned. Does the state machine still execute?'],
  'pio-fifo':['In the C program, write zero instead of one to the PIO TX FIFO register at PIO+0x10.','Compare Remaining TX FIFO words and Modeled LED state; leave the PIO program unchanged.'],
  'pio-input':['With Virtual GPIO3 level High, return bit plus one in the C program, not a different PIO capture.','Compare Modeled GPIO3 input, Returned captured word and RX FIFO level.'],
  'pio-capture':['Change runLength=4 to runLength=2 in the C stimulus body, leaving the PIO token/IN/PUSH program unchanged.','Compare the actual captured waveform, Captured transitions, Captured sample count, Stimulus mismatches and Capture status.'],
  'multicore-mailbox':['Change the producer assignment data=42 to data=77; keep the ready/consumer protocol.','Compare Actual shared data, Actual ready flag and Returned data.'],
  'multicore-atomic':['Increase the main-hart loop bound from 10 to 12; leave the peer’s eight increments unchanged.','Predict Actual shared counter and Returned count; inspect Core 1 executed instructions.'],
  'multicore-reduce':['In the shared array, change the final element from 8 to 18.','Compare Actual peer partial sum and Combined returned sum. Which partition changes?'],
  'cooperative-ticks':['Change the slow-task modulo condition from every three ticks to every four.','Predict the dispatch counts; inspect Returned encoded dispatch count (ten times fast plus slow).'],
  'deadline-budget':['Raise the duration comparison threshold from 4 to 5.','Compare Synthetic duration words in SRAM and Missed-deadline count; these are synthetic scheduler units.'],
  'runtime-state':['Reduce the number of scheduler turns from nine to six.','Predict Completed record cycles from the state sequence.'],
  'fixed-point-filter':['Change the fourth sample from 20 to 24.','Compare Actual source words and Returned integer mean. Where does integer division truncate?'],
  'mixed-kernel':['In the C caller, pass 4 instead of 3 as the third operand of mac; keep the assembly helper unchanged.','Compare Computed equality flag and Returned flag. Why does the comparison now differ?'],
  'audio-table':['Change the qualifying condition from strictly positive to nonnegative.','Count the zero values in Actual signed table and predict Returned qualifying count.'],
  'gnss-checksum':['Return the bad-frame count instead of the good-frame count.','Compare Returned frame count and RX bytes remaining; the serial data is a local fixture.'],
  'gnss-frame-boundary':['Return whether complete equals 2 instead of returning the count itself.','Predict Returned count or check (Boolean 0 or 1); should an incomplete tail qualify?'],
  'gnss-stream':['In the receive loop, break rather than continue at the first empty receive (c<0).','Compare Complete frames returned and RX bytes remaining. Why can stopping early lose a frame?'],
  'gnss-fix':['Test status V (void) rather than A (active) in the field comparison.','Compare Selected fix-status count and RX bytes remaining.'],
  'gnss-utc':['Calculate minutes since midnight instead of seconds: multiply hours by 60, add minutes, omit seconds.','Compare Returned time (starter s; challenge min), using seconds before the edit and minutes after it.'],
  'gnss-position':['Return milli_minutes directly instead of converting to thousandths of a degree.','Interpret Returned coordinate quantity (see source units) as thousandths of a minute after the edit, not a geographic position in degrees.'],
  'modem-attention':['Change the local practice command from AT to AT+UNKNOWN.','Compare Observed modem commands and Returned OK flag; no radio or live modem is involved.'],
  'modem-retry':['Change the attempt loop bound from three to one.','Compare Observed command log, Simulated registration and Returned successful attempt or zero.'],
  'modem-timeout':['Limit the retry loop to one attempt instead of two.','Compare Observed command log and Returned successful attempt or zero.'],
  'telemetry-auth':['Change the local practice token LAB to BAD in the command string.','Compare Observed command log, Accepted practice records and Returned ACK flag. This is a local fixture, not real authentication.'],
  'telemetry-interruption':['Return a Boolean pending flag instead of the pending record value.','Compare Returned record or pending flag and Accepted practice records; a nonzero pending flag is not an acknowledgement.'],
  'scope-buffer':['Return hi (maximum ADC count) instead of hi-lo (peak-to-peak span).','Compare DMA word transfers and Returned ADC quantity (counts): after this edit the return is maximum, not span.'],
  'scope-poll':['With Square wave selected, double INTERVAL from 250 to 500.','Compare Programmed interval (model ticks), Captured samples and the captured waveform’s time axis and peak-to-peak counts.'],
  'scope-dma':['With Square wave selected, raise THRESHOLD from 2000 to 3900, above the fixture peak.','Compare DMA word transfers, Returned span in counts and the trigger line below the captured waveform. Does changing the trigger alter the samples?'],
  'synth-pwm':['Change the final amplitude table entry from 4 to 12.','Compare Actual amplitude table, Final compare B (counts) and Programmed duty.'],
  'station-sensor':['With the synthetic ADC input at 2500, raise the raw-count reporting threshold from 2000 to 3000.','Compare ADC conversion code, UART TX category and Returned raw count.'],
  'station-storage':['Divide the raw count by 32 rather than 16 before writing the storage byte.','Compare ADC conversion code, Completed SPI transactions and Readback value.'],
  'station-location':['Reduce the attempt bound from three to two; keep the prepared ADC count and local fixture unchanged.','Compare SPI readback record, Pending flag, SEND attempts, Final station status and Accepted practice records.'],
  'ml-features':['Raise the last signed sample from 8 to 12.','Predict Returned mean absolute amplitude using Actual signed samples.'],
  'ml-quantized':['Reduce the third weight from 4 to 2; keep the input words unchanged.','Predict Returned accumulator using Actual input words and Actual signed weights.'],
  'ml-classifier':['Raise the classifier threshold from 8 to 12, leaving the weights and input fixed.','Compare Returned class flag; explain why the same score can select a different class.'],
  'arm-add':['In the Thumb program, change the immediate addend from 21 to 9.','Predict Actual r0 integer and inspect APSR NZCV bits.'],
  'arm-loop':['Initialize r1 to 4 instead of 5.','Predict Actual r0 sum; compare Final r1 loop count and APSR NZCV bits.'],
  'arm-call':['Load 20 instead of 10 into r1 before the function call.','Predict Actual r0 difference; inspect the stack pointer and link register in the result.'],
  'arm-gpio':['Change the final store offset from 0x18 (SIO OUT_SET) to 0x20 (OUT_CLR).','Compare Actual SIO latch and Modeled LED state; leave the output enable write unchanged.'],
  'arm-memory':['Change the initial .word from 35 to 23, leaving the add/store/reload instructions unchanged.','Predict Actual SRAM word and Actual r0 reload after adding seven.'],
};
export const editorNames={source:'Editable C program',assembly:'Editable assembly companion',pio:'Editable PIO assembly'};
export function challengeGuide(lesson,arm=false){
  const [action,evidence]=prompts[lesson.id];
  const {from,to,target='source'}=lesson.challenge;
  const original=lesson[target];
  if(typeof original!=='string'||original.split(from).length!==2)throw Error('Challenge edit must identify one unique starter occurrence: '+lesson.id);
  return {action,evidence,target,editor:arm?'Editable Thumb assembly':lesson.language==='assembly'?'Editable RISC-V assembly':editorNames[target],from,to,line:original.slice(0,original.indexOf(from)).split('\n').length};
}
export function focusEditor(id,from){
  const textarea=document.getElementById(id);
  if(textarea?.dataset.editorMounted){
    textarea.dispatchEvent(new CustomEvent('pico-focus-edit',{detail:from}));return;
  }
  if(textarea){textarea.focus({preventScroll:true});textarea.scrollIntoView({block:'center'});}
}
export function renderChallenge(container,guide){
  const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
  const heading=el('h3','Try it yourself');
  const action=el('p',guide.action);
  const locate=el('p','Edit '+guide.editor+' (starter line '+guide.line+'; line numbers may change in your draft).');
  const hint=document.createElement('details');hint.append(el('summary','Show exact edit hint'));
  const before=el('code',guide.from),after=el('code',guide.to);
  const change=document.createElement('p');change.append('Replace ',before,' with ',after,'.');hint.append(change);
  const button=el('button','Go to '+guide.editor);button.type='button';button.onclick=()=>focusEditor(guide.target,guide.from);
  const evidence=el('p',guide.evidence);
  const flow=el('p','After editing, click Build & run again, inspect the fields above, then click Check challenge. Check compares the executed model state; it does not build or run code.');
  container.replaceChildren(heading,action,locate,hint,button,evidence,flow);
}
export function assessmentState({machine,building=false,busy=false,fault=false,stale=false,returned=false}){
  if(building||busy)return 'Wait for the model build/run to finish.';
  if(fault)return 'Execution stopped on a fault. Correct the program and Build & run again.';
  if(stale)return 'Previous evidence is no longer current. Click Build & run again before checking.';
  if(!machine)return 'Click Build & run to generate model evidence before checking.';
  if(!returned)return 'The model is paused before the hold loop. Click Run more until it returns, then check.';
  return 'Model evidence is ready. Inspect the observations, then click Check challenge.';
}

export const baselineGuides={
  baseline:{from:'0x18(t0)',to:'0x20(t0)',action:'Predict what replacing the final sw t1, 0x18(t0) (OUT_SET) with sw t1, 0x20(t0) (OUT_CLR) will do.',evidence:'Compare the SIO latch, output enable and modeled LED.'},
  led:{from:'li t1, 0x56',to:'li t1, 0x156',action:'Set the GPIO25 pad ISO bit by changing li t1, 0x56 to li t1, 0x156, leaving the latch set.',evidence:'Compare the SIO latch, GPIO25 pad and modeled LED. Why can the latch remain high while the LED is off?'},
  input:{from:'beqz t2, low',to:'bnez t2, low',action:'After Build & run, select High in Virtual GPIO3 level and Run 2,000 instructions. Predict what inverting the branch (beqz t2, low → bnez t2, low) will do.',evidence:'Keep High selected for the rebuild; then switch Low and Run 2,000 instructions to compare. Inspect modeled LED and actual MMIO writes.'},
  timer:{from:'li t4, 64',to:'li t4, 128',action:'Predict the effect of doubling the wait by changing li t4, 64 to li t4, 128.',evidence:'Compare total LED transitions and last interval at the same 2,000-instruction budget. Model ticks are not hardware microseconds.'}
};
export function renderManualChallenge(container,id){
  const guide=baselineGuides[id];
  const p=document.createElement('p');p.textContent='Click Build & run to establish the starter observation. '+guide.action;
  const b=document.createElement('button');b.type='button';b.textContent='Go to RISC-V assembly';b.onclick=()=>focusEditor('source',guide.from);
  const evidence=document.createElement('p');evidence.textContent='Edit RISC-V assembly, then click Build & run again. '+guide.evidence+' This is a manual comparison; there is no automatic Check challenge.';
  container.replaceChildren(p,b,evidence);
}
