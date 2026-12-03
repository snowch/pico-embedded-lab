// Exact original starter excerpts from each architecture, not computed observations.
export const comparisonNotes={
  'abi-mixed':{
    snippets:[
      ['source','extern int difference(int a, int b);','The declaration specifies the name and two integer arguments without defining the function in this C source. The separately assembled companion defines it; the linker resolves the call.'],
      ['source','int main(void) { return difference(52, 10); }','The RV32 integer calling convention places the first argument in a0 and the second in a1. C main returns the result of the call rather than doing the subtraction itself.'],
      ['assembly','difference:\n    sub a0, a0, a1\n    ret','At this linked label, SUB subtracts the second argument from the first and stores the result in a0. RET jumps through the return address register ra; the result remains in a0 for the caller.']
    ],
    prediction:'Predict Returned difference with arguments 52 and 10, then Build & run. Change only the second argument to 20. Observe the genuine returned value and compare with the separate Thumb call exercise (r0/r1 and LR). Model calls are not physical boot or measured performance.'
  },
  'compare-loop':{
    snippets:[
      ['source','unsigned n=5,sum=0;','Start the unsigned count at five and the accumulator at zero. Both are local integer variables, not independent device timers.'],
      ['source','while(n){sum+=n;n--;}\n    return sum;','While n is nonzero, add it to sum, then decrement it. The C compiler emits actual instructions and a conditional branch; the loop stops when n becomes zero. The returned sum is in a0.']
    ],
    prediction:'Predict Returned sum for n=5. Build & run; inspect the disassembly and Executed model instructions (including hold loop). Change only n to 4; compare the result with the Thumb version. The model instruction count includes the hold loop and is not physical time, speed or a direct count of loop iterations.'
  },
  'compare-memory':{
    snippets:[
      ['source','volatile unsigned value=35;','This initialized named word is placed in the linked SRAM image. Volatile tells the compiler that accesses are observable and cannot be replaced by a cached constant.'],
      ['source','value+=7;\n    return value;','Load the current word, add seven and store the result. Read the word again for the return. The model reads the real symbol location for the SRAM observation, independently of the returned register.']
    ],
    prediction:'Predict Actual SRAM value and Returned a0. Build & run, inspect the actual word and disassembly, then start the word at 23 for the challenge. Compare with the independent Thumb load/store/reload example. No physical memory timing is established.'
  }
};
export const armNotes={
  'arm-add':{
    snippets:[
      ['source','.syntax unified\n.cpu cortex-m33\n.thumb\n.text\n.global main\n.thumb_func','Assembler directives select unified syntax, Cortex-M33 Thumb instruction encodings, the code section and the entry symbol. They are not executed CPU instructions. The model loads at the linked entry, not the physical reset vector.'],
      ['source','movs r0,#21\n    adds r0,#21','MOVS initializes r0 with the immediate 21; ADDS adds another immediate to the current r0. The S forms update condition flags. N/Z describe sign/zero; ADDS also sets C (carry) and V (signed overflow).'],
      ['source','hold: b hold','Branch to the named hold label repeatedly, leaving the integer in r0. The ABI uses r0 to return an integer, comparable with a0 in RV32.']
    ],
    prediction:'Predict Actual r0 integer and APSR NZCV bits (N/Z/C/V in bits 31–28). Build & run, then change only the second addend to 9. Compare the actual result and flags with the original. The separate model is not a physical boot or full Cortex-M33 qualification.'
  },
  'arm-loop':{
    snippets:[
      ['source','movs r0,#0\n    movs r1,#5','Initialize r0 as the accumulator and r1 as the count. The next label marks the start of the repeated work.'],
      ['source','adds r0,r1\n    subs r1,#1\n    bne loop','Add current r1 to r0, then subtract 1 from r1. SUBS updates NZCV; in particular Z becomes set when the new count is zero. BNE branches if Z is clear, rather than comparing two explicit registers as RV32 commonly does.']
    ],
    prediction:'Predict Actual r0 sum, Final r1 loop count and APSR NZCV bits after the final decrement. Build & run; then change the starting count to four. Compare actual flags and result, not physical timing.'
  },
  'arm-call':{
    snippets:[
      ['source','movs r0,#52\n    movs r1,#10\n    bl difference','The integer ABI passes the first two arguments in r0/r1. BL branches to the subroutine and places the return address (with Thumb state bit) in the link register LR.'],
      ['source','push {r4,lr}\n    subs r4,r0,r1\n    adds r0,r4,#0','Save r4 and LR on the downward-growing stack (SP decreases by eight bytes). Compute the difference in r4, then copy it into the integer result register r0.'],
      ['source','pop {r4,pc}','Restore the saved r4 and load the saved return address into PC. SP returns to its original value; this actual starter returns through POP, not a separate BX LR instruction.']
    ],
    prediction:'Predict Actual r0 difference; note Final stack pointer and Final link register after Build & run. Use Build & step / Step to inspect SP at entry and after PUSH/POP if desired. Change the second argument to 20 for the challenge. SP and LR come from executed model instructions, not physical startup.'
  },
  'arm-gpio':{
    snippets:[
      ['source','ldr r1,=0x40023000\n    movw r0,#0x240\n    str r0,[r1]','The assembler resolves the literal address, MOVW sets the reset mask, and STR writes a word to the register addressed by r1. This releases reset for the modeled I/O bank and pads.'],
      ['source','ldr r1,=0x400280cc\n    movs r0,#5\n    str r0,[r1]\n    ldr r1,=0x40038068\n    movs r0,#0x56\n    str r0,[r1]','Select function 5 (SIO) for GPIO25 and write the pad control word 0x56 with isolation clear. These are actual scoped bus writes, not pin voltage measurements.'],
      ['source','movw r1,#0\n    movt r1,#0xd000\n    movs r0,#1\n    lsls r0,r0,#25','MOVW and MOVT form the 32-bit SIO base address in r1. Shift the value one left by 25 to select only GPIO25.'],
      ['source','str r0,[r1,#0x38]\n    str r0,[r1,#0x18]','Store the mask to OE_SET to enable output and OUT_SET to set the latch. These are separate from pad isolation and mux. Changing the final offset to OUT_CLR clears the selected bit.']
    ],
    prediction:'Predict GPIO25 mux, GPIO25 isolation, Actual SIO latch and Modeled LED state. Build & run, then edit only the last store offset to 0x20. Compare actual latch and output enable with the unchanged configuration. No actual voltage or physical GPIO operation is measured.'
  },
  'arm-memory':{
    snippets:[
      ['source','.data\n.align 2\nvalue: .word 35','The data section holds the named initialized word. In this ARM assembler .align 2 aligns to a 4-byte boundary; .word emits 32 bits. The model loader places the word in SRAM.'],
      ['source','ldr r1,=value\n    ldr r0,[r1]','The first pseudo-instruction loads the linked address of value into r1, not its contents. The second loads the word at that address into r0. The assembler may emit a literal pool (placed by .ltorg).'],
      ['source','adds r0,#7\n    str r0,[r1]\n    ldr r0,[r1]','Add seven, store the updated word to SRAM, then load it again. The actual SRAM observation reads the named ELF symbol; the reloaded result is independently in r0.']
    ],
    prediction:'Predict Actual SRAM word and Actual r0 reload. Build & run; compare the actual symbol and register. Change only the initialized .word to 23 for the challenge, then compare with the RV32 volatile example. No physical SRAM timing is measured.'
  }
};
export const baselineNotes={
  baseline:{
    snippets:[
      ['source','li t0, 0xd0000000     # SIO register base\n    li t1, 1 << 25       # GPIO 25 bit mask','LI is an assembler pseudo-instruction that loads a constant. t0 holds the SIO address, t1 a mask selecting bit 25. The small reference RV32I model preconfigures the mux and pad for SIO; this is not how a board boots.'],
      ['source','sw t1, 0x38(t0)      # GPIO_OE_SET: enable output\n    sw t1, 0x18(t0)      # GPIO_OUT_SET: set output high','SW stores a 32-bit word at the base register plus an immediate offset. The first write sets output enable (OE) and the second sets the output latch. They are distinct register aliases, not SRAM.'],
      ['source','hold:\n    j hold','The final jump repeatedly branches to the same linked label. The instruction-budget pause leaves the latch observable.']
    ],
    prediction:'Predict the SIO latch, GPIO 25 SIO OE and LED state from the two stores. Build & run, then manually replace only the output-set offset 0x18 with 0x20 (OUT_CLR). Compare actual latch and LED with the same OE. No physical pin or boot behavior is verified.'
  },
  led:{
    snippets:[
      ['source','li t0, 0x40023000    # RESETS atomic CLR alias\n    li t1, 0x240\n    sw t1, 0(t0)','Release modeled I/O and pad reset by writing the selected mask at the reset-clear alias. This is explicit setup rather than the preconfigured reference.'],
      ['source','li t1, 5\n    sw t1, 0xcc(t0)     # GPIO25_CTRL','Select SIO function 5 for GPIO25 in its control register.'],
      ['source','li t0, 0x40038000    # PADS_BANK0\n    li t1, 0x56\n    sw t1, 0x68(t0)     # GPIO25: IE on, ISO and OD off','Write the GPIO25 pad word. The isolation bit is bit 8 (0x100); 0x156 sets isolation while 0x56 clears it. The separate later SIO stores set both OE and latch.']
    ],
    prediction:'Predict GPIO25 mux/pad/drive in the configuration line, SIO latch, GPIO 25 SIO OE and LED. Build & run; manually change only 0x56 to 0x156. Compare latch and OE with actual modeled drive and LED. No physical voltage or external lamp is measured.'
  },
  input:{
    snippets:[
      ['source','lw t2, 4(t0)        # SIO GPIO_IN\n    andi t2, t2, 8','Load the SIO input register then bitwise AND with 8 (1 shifted left 3); only GPIO3 remains. The selector supplies an ideal virtual level rather than a physical switch waveform.'],
      ['source','beqz t2, low\n    sw t1, 0x18(t0)\n    j poll\nlow:\n    sw t1, 0x20(t0)\n    j poll','Branch to low when the selected bit is zero. Otherwise set GPIO25 and repeat. The low path clears the latch. The branches and actual stores keep polling, independently of the instruction budget.']
    ],
    prediction:'Build & step to enable Virtual GPIO3 level; predict SIO latch and LED when Low, then run and compare. Select High and Run 2,000 instructions again. Keep High for the manual change from BEQZ to BNEZ; predict the inverted output. The modeled input is not an electrical waveform.'
  },
  timer:{
    snippets:[
      ['source','li t3, 0x800000\n    sw t3, 0(t2)        # Release TIMER0\n    li t2, 0x400b0000\n    lw t3, 0x28(t2)     # TIMERAWL\n    li t4, 64','Release TIMER0 from modeled reset, then read its raw-low counter. Keep the starting counter in t3 and the threshold in t4. In this model the counter advances by instruction ticks.'],
      ['source','lw t5, 0x28(t2)\n    sub t5, t5, t3\n    bltu t5, t4, wait','Read the counter again, subtract the starting value modulo 2^32, and wait while the unsigned difference is below the threshold. BLTU compares unsigned registers, not signed values or an elapsed hardware clock.'],
      ['source','sw t1, 0x28(t0)     # GPIO_OUT_XOR\n    lw t3, 0x28(t2)\n    j wait','XOR toggles only the selected latch bit; read a new starting counter and repeat. The observed interval includes extra instructions around the poll, not just the threshold.']
    ],
    prediction:'Predict whether Total transitions since build is nonzero and Last interval is at least 64 modeled ticks. Build & run; note the trace and compare equal instruction budgets after manually changing the threshold to 128. Predict longer intervals and fewer transitions, not measured microseconds or physical frequency.'
  }
};
