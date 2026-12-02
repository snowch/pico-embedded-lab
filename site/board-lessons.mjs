// Full editable programs for the explicitly qualified program-entry board profile.
const setup = `    # Release I/O bank and pads from model reset.
    li t0, 0x40023000    # RESETS atomic CLR alias
    li t1, 0x240
    sw t1, 0(t0)
    # Select SIO for GPIO25 and clear pad isolation.
    li t0, 0x40028000    # IO_BANK0
    li t1, 5
    sw t1, 0xcc(t0)     # GPIO25_CTRL
    li t0, 0x40038000    # PADS_BANK0
    li t1, 0x56
    sw t1, 0x68(t0)     # GPIO25: IE on, ISO and OD off
    li t0, 0xd0000000    # SIO
    li t1, 1 << 25
    sw t1, 0x38(t0)     # GPIO_OE_SET
`;
const head='.text\n.globl main\nmain:\n';
export const boardLessons={
  led:{
    title:'Configure the virtual GPIO pin',
    experiment:'Run the full program, then change the GPIO25 pad value from 0x56 to 0x156 (ISO set). Compare the SIO latch with the LED. Why is an asserted output latch not sufficient?',
    explanation:'Pin mux selects SIO, the pad must leave isolation and permit output, and SIO OE enables output. A high latch then drives the modeled GPIO25 LED. This is digital functional behavior, not an electrical measurement.',
    source:head+setup+`    sw t1, 0x18(t0)     # GPIO_OUT_SET
hold: j hold
`
  },
  input:{
    title:'Drive an LED from a button',
    experiment:'After Build & run, choose GPIO3 high, then Run 2,000 instructions; choose low and run again. Predict the LED state and inspect the GPIO writes.',
    explanation:'The program reads SIO GPIO_IN and branches on bit 3. A virtual switch supplies a deterministic digital level; the input pad must be enabled and not isolated. Repeated polling is not an interrupt.',
    source:head+setup+`    li t2, 0x40028000
    li t3, 5
    sw t3, 0x1c(t2)     # GPIO3_CTRL
    li t2, 0x40038000
    li t3, 0x56
    sw t3, 0x10(t2)     # GPIO3 pad
poll:
    lw t2, 4(t0)        # SIO GPIO_IN
    andi t2, t2, 8
    beqz t2, low
    sw t1, 0x18(t0)
    j poll
low:
    sw t1, 0x20(t0)
    j poll
`
  },
  timer:{
    title:'Poll a modeled timer',
    experiment:'Click Build & run with li t4, 64 (2,000 instructions). Note the total LED transitions and last interval below the editor. Change li t4, 64 to li t4, 128 and click Build & run again for the identical budget from reset. Compare the count and interval: a longer wait gives fewer transitions. Loop and GPIO instructions add overhead. These are modeled instruction ticks, not hardware microseconds.',
    explanation:'TIMER0 raw low register advances by one virtual tick per successfully executed instruction once released from reset. The program compares elapsed unsigned ticks and XORs the LED latch. No RP2350 clock-tree or cycle-accuracy claim is made.',
    source:head+setup+`    li t2, 0x40023000
    li t3, 0x800000
    sw t3, 0(t2)        # Release TIMER0
    li t2, 0x400b0000
    lw t3, 0x28(t2)     # TIMERAWL
    li t4, 64
wait:
    lw t5, 0x28(t2)
    sub t5, t5, t3
    bltu t5, t4, wait
    sw t1, 0x28(t0)     # GPIO_OUT_XOR
    lw t3, 0x28(t2)
    j wait
`
  }
};
