// Original-starter excerpts, not simulated outputs. Keep hardware assumptions
// distinct from the actual functional model observations.
export const gpioEventNotes={
  'pad-isolation':{
    snippets:[
      ['source','REG(PADS + 4 + 4 * pin) = 0x56;','Each GPIO has its own pad control word. The prepared helper writes 0x56, with isolation clear, so the output can reach the pin.'],
      ['source','REG(SIO + 0x18) = LED;','The SIO output-set write stores bit 25 in the latch. Output enable (OE) was set by init_pin; neither alone proves that the pin is driven.'],
      ['source','REG(PADS + 4 + 4 * 25) = 0x156;','The hexadecimal values 0x156 and 0x56 differ only by 0x100 (bit 8, ISO). Setting ISO isolates the pad without clearing the stored output bit or OE.']
    ],
    prediction:'Predict GPIO25 isolation, SIO output latch and Modeled LED state separately. Build & run; inspect those fields and SIO output enable. Clear only ISO for the challenge. Does the latch change when the modeled LED changes? No actual pin voltage is measured.'
  },
  'button-c':{
    snippets:[
      ['source','init_pin(3, 0);','Prepare GPIO3 as an input; GPIO25 is separately prepared as an output. Choose an ideal virtual input level, not an electrical switch waveform.'],
      ['source','unsigned v = REG(SIO + 4) & 8;','SIO+4 is the input register address. Decimal 8 equals 1 shifted left by 3, selecting bit 3. Bitwise AND keeps that bit and discards all other input bits. v is zero for Low and nonzero for High.'],
      ['source','if (v) REG(SIO + 0x18) = LED;\n    else REG(SIO + 0x20) = LED;','The Boolean test is true for nonzero v. OUT_SET (0x18) sets the LED bit, OUT_CLR (0x20) clears it. The return expression v != 0 reports the input test, not the LED.']
    ],
    prediction:'Select Low in Virtual GPIO3 level (applied during execution), predict Model GPIO3 input, Returned input test and Modeled LED state, then Build & run. Select High and rebuild to compare. Keep High selected and invert only the condition for the challenge; predict whether the input result or LED changes. Physical switch wiring is separate and unverified.'
  },
  'counter':{
    snippets:[
      ['source','for (i=0; i<6; ++i) {','The loop starts at zero and stops before six: the exclusive bound gives six iterations, ending at i=5.'],
      ['source','REG(SIO + 0x20) = 15;\n        REG(SIO + 0x18) = i;','15 is binary 1111 (0xf), a mask selecting GPIO0–3. CLR first clears these four latch bits, then SET writes the bits of the current i without disturbing unrelated bits.'],
      ['source','return REG(SIO + 0x10) & 15;','OUT reads back the actual stored latch. The mask retains only its low four bits; the returned count is not a second independent counter.']
    ],
    prediction:'Predict the Low four latch bits as four binary digits and the decimal Returned low-bit count after the last iteration. Build & run; compare those fields and the SIO output latch. For the challenge predict again with exclusive bound 10. No onboard GPIO25 LED is involved.'
  },
  'traffic-state':{
    snippets:[
      ['source','unsigned states[] = {1,2,4,2};','The table encodes red, amber, green, amber as one selected bit: binary 001, 010, 100, 010. These are names for stored GPIO0–2 masks, not measured lamp colors.'],
      ['source','for (i=0;i<3;i++) {','The exclusive bound three selects table entries 0, 1 and 2. The fourth entry is available for the challenge.'],
      ['source','REG(SIO + 0x20) = 7;\n        REG(SIO + 0x18) = states[i];','Seven is binary 111: clear the old three bits before setting the next one. Otherwise multiple outputs could stay asserted.']
    ],
    prediction:'Predict the last Actual low-three mask and Decoded modeled state. Build & run and compare the actual returned mask. For the challenge include the fourth table entry without altering the table or mask. This is a functional state-machine example, not a physical traffic controller or timed lamp sequence.'
  },
  'timer-c':{
    snippets:[
      ['source','REG(RESET_CLR) = 0x800000;','Release TIMER0 from model reset. In this deliberately limited model its low counter advances by modeled instruction ticks, not hardware microseconds.'],
      ['source','unsigned start = REG(TIMER_LO);\n    while ((unsigned)(REG(TIMER_LO)-start) < 64) {}','Read the low counter once, then repeatedly read it and subtract start. Unsigned subtraction computes elapsed low-counter ticks modulo 2^32; the loop exits when that difference reaches 64.'],
      ['source','REG(SIO + 0x18) = LED;\n    return 64;','The output write occurs after the wait. The return value is the literal 64, not elapsed time; trace-derived Release → OUT write includes instructions before and after the polling loop.']
    ],
    prediction:'Predict Returned delay constant and whether Release → OUT write (model ticks) is at least 64, then Build & run and inspect the actual trace-derived interval and Modeled LED state. Change only the final output alias for the challenge; compare the interval and constant again. No hardware time or rate is measured.'
  },
  'debounce-fixture':{
    snippets:[
      ['source','unsigned samples[] = {0,1,0,1,1,1,0,1,0,0,0};','A local array represents a sequence of ideal sampled values. It is not recorded switch bounce or a real sampling interval.'],
      ['source','if(samples[i]!=candidate){candidate=samples[i];count=0;}','A different sample starts a new candidate run and resets its consecutive sample count.'],
      ['source','if(count<3)count++;\n        if(count==3 && stable!=candidate){stable=candidate;changes++;}','The count saturates at three. Accept a different stable state only after three equal samples; changes counts accepted transitions, not the number of samples.']
    ],
    prediction:'Read the sample sequence, track candidate/count/stable on paper and predict Accepted transition count. Build & run, compare the returned count, then change the acceptance condition to one consecutive sample. Predict whether more or fewer transitions will be accepted; no physical contact or duration is observed.'
  },
  'machine-timer-irq':{
    snippets:[
      ['source','timer_setup(100);\n    while(!fired){}','Ask the assembly helper for a compare time 100 model ticks ahead, then wait until the interrupt service routine (ISR) changes the volatile SRAM word fired. A trap is a CPU transfer to a handler rather than an ordinary function call.'],
      ['assembly','la t0, timer_handler\n    csrw mtvec,t0','The handler label has an actual linked address. Write it to mtvec, the machine trap-vector control register, so the model can enter this handler.'],
      ['assembly','lw t1,0x1b0(t0)\n    add t1,t1,a0','Read the machine timer low word and add the requested delay in a0. The following stores set the comparator; the simple starter uses the low-counter range, not a general rollover-safe physical timer routine.'],
      ['assembly','csrs mie,t1\n    csrsi mstatus,8','The preceding li t1,128 selects machine timer interrupt enable (bit 7); the mstatus write sets global machine interrupt enable (bit 3). When the compare is reached the CPU can trap.'],
      ['assembly','la t0, fired\n    lw t1,0(t0)\n    addi t1,t1,1\n    sw t1,0(t0)','The handler first moves the compare into the distant future (acknowledging the pending request), then loads, increments and stores the counter. The prepared handler saves and restores its temporary registers.'],
      ['assembly','mret','Machine return resumes execution at the interrupted location; it is not the ordinary ret used by timer_setup. C then leaves the wait loop and returns fired.']
    ],
    prediction:'Predict Machine trap count and Actual ISR count in SRAM, then Build & run and compare both with Returned integer and Last model trap cause. Change only the final C return expression to add one; predict which counts remain unchanged. The physical candidate uses a separate SDK-compatible vector adapter; actual interrupt latency and board behavior are unverified.'
  },
  'machine-ecall':{
    snippets:[
      ['source','unsigned enable=0;','Choose the global machine interrupt enable before ECALL. The synchronous instruction causes a trap even when this bit is clear. The assembly routine restores the caller’s original MIE afterwards.'],
      ['assembly','lab_ecall:\n    ecall','ECALL is an actual 32-bit instruction. From machine mode it causes exception 11, with the interrupt bit in MCAUSE clear, unlike the asynchronous timer cause 0x80000007.'],
      ['assembly','csrr t0,mstatus\n    li t1,0x1888\n    and t0,t0,t1','The handler masks the MPP, MPIE and MIE fields in the actual status CSR. MPP records machine mode; MIE is cleared and MPIE holds the previous MIE.'],
      ['assembly','csrr t0,mepc\n    addi t0,t0,4','MEPC points at the actual ECALL, so advance four bytes for this known instruction. The timer handler does not advance its interrupted PC. Never skip an arbitrary fault.'],
      ['assembly','lab_resume:\n    auipc t0,0','The AUIPC executes at the resumed instruction and captures its actual PC. MRET restores MIE from MPIE and resumes there, not at an ordinary function return address.']
    ],
    prediction:'Predict Machine trap count, Last model trap cause, Actual handler count, Saved ECALL PC, Handler MSTATUS (MPP/MPIE/MIE), Programmed return PC, Actual resumed PC, MIE before ECALL (mask), MSTATUS after MRET (mask), Resume delta (bytes), Actual resume count and Returned restored MIE bit. Build & run, then change enable=0 to enable=1. The same cause 11 occurs; only prior/restored MIE and MPIE differ. Compare with the previous timer interrupt.'
  }
};
