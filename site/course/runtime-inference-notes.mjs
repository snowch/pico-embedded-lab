// Read-only original starter excerpts; observations are from executed code.
export const runtimeInferenceNotes={
  'cooperative-ticks':{
    snippets:[
      ['source','for(ticks=1;ticks<=12;ticks++){','The loop visits the integers 1 through 12 inclusive. Each is a logical scheduler opportunity, not a hardware timer reading.'],
      ['source','if(ticks%2==0)fast++;\n        if(ticks%3==0)slow++;','The remainder operator % gives zero when ticks is divisible by the interval. Each independent if can increment its counter; both may run on the same turn. Here dispatch means counting opportunities, not executing separate tasks.'],
      ['source','return fast*10+slow;','Encode the two one-digit counts in one decimal integer: fast in the tens place and slow in the units place. This encoding is only unambiguous while each count is a single digit.']
    ],
    prediction:'List the turns divisible by two and by three, then predict Returned encoded dispatch count. Build & run and decode the result. For the challenge change only the slow interval to four; predict both counts again. These are logical turns, not an RTOS or measured scheduling latency.'
  },
  'deadline-budget':{
    snippets:[
      ['source','unsigned durations[]={2,6,3,5};','The four values are synthetic job durations already stored in SRAM; the program does not measure CPU running time. They share an abstract unit with the deadline.'],
      ['source','for(i=0;i<4;i++)if(durations[i]>4)missed++;','Inspect each duration once. Strict greater-than counts only jobs that exceed the deadline, not jobs exactly on it. Increment missed for each true comparison.']
    ],
    prediction:'Predict Synthetic duration words in SRAM and Missed-deadline count at deadline 4. Build & run, then change only the deadline to 5. Does a duration equal to 5 count as missed? No real latency or real-time guarantee is measured.'
  },
  'runtime-state':{
    snippets:[
      ['source','unsigned state=0,cycles=0,tick;','Keep the state between turns. Interpret 0 as INIT, 1 as SAMPLE and 2 as SAVE in this educational state-machine example. These numbers represent progress, not actual I/O work.'],
      ['source','for(tick=0;tick<9;tick++){\n        if(state==2){cycles++;state=0;}\n        else state++;','Execute exactly one transition per logical turn. From state 0, advance to 1, then 2, then on the third turn count a completed record and return to 0. The loop stops before tick 9.']
    ],
    prediction:'Track state and cycles for nine turns; predict Completed record cycles. Build & run, then reduce the exclusive bound to six. How many complete three-turn cycles remain? This is a state-machine policy, not a preemptive scheduler or timed record capture.'
  },
  'fixed-point-filter':{
    snippets:[
      ['source','unsigned samples[]={8,12,16,20};','The four unsigned integers form a bounded sample window in SRAM. No analogue signal is being sampled here.'],
      ['source','for(i=0;i<4;i++)total+=samples[i];\n    return total/4;','Sum the four values, then divide by the number of samples to obtain the integer mean. Unsigned integer division drops any remainder; dividing each sample separately would lose precision.']
    ],
    prediction:'Predict Actual source words and Returned integer mean, then Build & run. Replace only the last sample with 24 and recompute the mean. The window and result are real model memory/arithmetic, not measured signal filtering or analogue calibration.'
  },
  'mixed-kernel':{
    snippets:[
      ['source','unsigned c=7*9+3;\n    unsigned a=mac(7,9,3);','Compute a multiply-accumulate (MAC) expression in C and call the separately assembled function with the same operands. The RV32 calling convention passes these three integers in a0, a1 and a2.'],
      ['assembly','mul a0,a0,a1\n    add a0,a0,a2\n    ret','MUL writes the low 32 bits of the product to a0. ADD adds the third operand to that result, also in a0. RET returns to the C caller, with a0 carrying the unsigned integer result.'],
      ['source','return c==a;','The equality operator compares the two computed values and yields 1 for true or 0 for false. The returned flag is not either MAC result.']
    ],
    prediction:'Calculate both expressions, predict Computed equality flag and Returned flag, then Build & run. Change only the third operand in the function call to 4. Compare the Boolean result again. No physical performance comparison is claimed.'
  },
  'audio-table':{
    snippets:[
      ['source','int wave[]={0,3,6,3,0,-3,-6,-3};','The signed integer table represents one illustrative quantized waveform period. Negative, zero and positive entries are distinct; the array is not acquired audio.'],
      ['source','for(i=0;i<8;i++)if(wave[i]>0)n++;','Visit all eight indices. The signed greater-than comparison accepts only values strictly above zero, so both zero entries are excluded. The counter tracks qualifying entries, not their sum.']
    ],
    prediction:'Predict Actual signed table and Returned qualifying count. Build & run, then change only > to >= so zero qualifies as well. Compare the count with the unchanged signed SRAM values. No playback or physical audio signal is measured.'
  },
  'synth-pwm':{
    snippets:[
      ['source','unsigned wave[]={8,12,15,12,8,4,0,4};','Eight illustrative amplitudes are stored as integer words. They are intended compare counts, not measured sound samples.'],
      ['source','pwm(15,8);\n    for(i=0;i<8;i++)REG(PWM+12)=wave[i]<<16;','Configure TOP=15 (16 period counts) and initial B compare 8. Write each table entry into the upper 16 bits of the compare register. There is no pacing delay between the writes, so this does not synthesize a time-calibrated audio waveform.'],
      ['source','return REG(PWM+12)>>16;','Read back the actual final compare B value. The programmed duty fraction is that high count divided by 16; it is not sound amplitude or frequency.']
    ],
    prediction:'Predict Actual amplitude table, Final compare B (counts) and Programmed duty, then Build & run. Change only the final table value from 4 to 12. Compare the final register and duty; no speaker, frequency or audible waveform is verified.'
  },
  'ml-features':{
    snippets:[
      ['source','int samples[]={-4,2,-6,8};','The input window contains four signed integers. This handcrafted example extracts a feature (a summary of input values), not a trained model.'],
      ['source','int x=samples[i];\n        total+=x<0?-x:x;','The conditional expression tests the sign of each sample. For a negative value use its negation, otherwise use the original value. For these small values the result is the absolute magnitude, so opposite signs do not cancel.'],
      ['source','return total/4;','Divide the sum of the four magnitudes by four to return an integer mean absolute amplitude; any fractional remainder is discarded.']
    ],
    prediction:'Predict Actual signed samples and Returned mean absolute amplitude, then Build & run. Change only the last amplitude to 12. Calculate the new feature; this does not establish a trained classifier or real-world recognition accuracy.'
  },
  'ml-quantized':{
    snippets:[
      ['source','int x[]={3,5,2},w[]={2,-1,4};','Pair each input with the weight at the same index. Weights are signed integers, so a negative weight can reduce the score. These are hand-specified practice values, not calibrated or trained parameters.'],
      ['source','int i,acc=1;\n    for(i=0;i<3;i++)acc+=x[i]*w[i];','Start the accumulator at one (the bias), then add each input-weight product. This is an integer dot product plus bias, sometimes used as a small inference kernel. The small values fit in signed int.'],
      ['source','return acc;','The returned signed integer is the computed score. It is not a probability or class label.']
    ],
    prediction:'Predict Actual input words, Actual signed weights and Returned accumulator, then Build & run. Change the third weight from 4 to 2 and recompute the score. No training, calibrated inference or physical performance is established.'
  },
  'ml-classifier':{
    snippets:[
      ['source','int i,acc=1;\n    for(i=0;i<3;i++)acc+=x[i]*w[i];','Calculate the same three-pair integer dot product plus bias as in the previous lab. The source operands stay unchanged in the challenge.'],
      ['source','return acc>=8;','The inclusive comparison returns 1 when the local score is at least eight, otherwise 0. This is a binary class flag rather than the score itself. The local accumulator is not independently exposed in the observation panel.']
    ],
    prediction:'Calculate the score on paper, then predict Actual input words, Actual signed weights and Returned class flag. Build & run; change only the threshold from 8 to 12. The score expression has not changed, but the Boolean decision can change. No real-world class accuracy is established.'
  }
};
