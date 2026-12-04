# M6: DMA, PIO, multicore, runtime and performance

Refs #7 / epic #1. This batch adds sixteen full programs, including a
machine-timer interrupt in module 3 and modules 8–12. The cumulative
canonical course contains 41 labs. Both starter and changed programs
compile and execute genuine RV32 instructions. Native GCC independently
executes the same observations in the model, not on physical hardware.

| Scope | Qualified functional model | Explicit limitation |
|---|---|---|
| DMA channel 0, base 0x50000000 | READ_ADDR, WRITE_ADDR, TRANS_COUNT, CTRL_TRIG EN/BUSY, word/half/byte size, fixed/increment addresses, one transfer per modeled tick; validates aligned SRAM ranges and bounds count to 4096 | Normal unpaced permanent request only; no DREQ, chaining, IRQ, ring, hardware arbitration, flash/other peripherals |
| PIO0 SM0, base 0x50200000 | CTRL, FSTAT/FLEVEL, TXF/RXF, 32 write-only instruction slots, CLKDIV=1, EXECCTRL wrap, SHIFTCTRL manual dirs, PINCTRL, SM_ADDR, blocking PUSH/PULL, SET pins/direction/X/Y, selected JMP, IN/OUT pins, delay, mux function 6, real observed samples | No side-set/autopush/autopull/IRQ/external clock, concurrent state machines, high banks, all PIO instruction variants or exact timing |
| PIO assembler | Genuine Pico SDK pioasm 2.3.1 WASM; JSON instruction encodings and wrap metadata supply a visible generated C header. Native pioasm output is compared on every authored PIO case. | Single origin-zero PIO v0 program, no side-set; explicit errors for unsupported runtime opcodes |
| Two harts | Two actual Hazard3 CPU instances alternate execution on shared SRAM and bus, distinct entry symbol and stacks, per-hart CPUID and real AMO/LR/SC invalidation | Deterministic program-entry model; no bootROM launch, SIO FIFO, actual parallel scheduling, complete synchronization or hardware memory consistency |
| Machine timer profile | SIO MTIME/MTIMEH/MTIMECMP/H/CTRL, modeled tick; actual machine-mode MIE/MTIE/MSTATUS/MTVEC, MCAUSE/MEPC and MRET, machine timer cause 7, direct SRAM vector; explicit opt-in | No true microsecond time, privilege switching, other IRQs/exception classes, full CSR implementation, timer peripheral IRQ controller |
| Scheduling/performance | Real C/assembly algorithm, fixed-point buffers, deadlines using synthetic traces, cooperative state machine and mixed-language kernel | No RTOS, physical deadlines, power or optimization performance assertions |

DMA writes notify the same SRAM cache/reservation invalidation as CPU writes.
PIO executes decoded actual 16-bit instructions, not source-pattern effects.
Two-hart operations execute machine code and are not two scripted traces.
Unsupported instruction/register access stops explicitly. Every lesson has
a measurable starter observation plus a changed-source challenge, including
actual PIO source edits. Displayed traces are derived from model state.

## Rebuild PIO assembler
Activate Emscripten 4.0.21; `npm run prepare:reference`; then
`bash tools/build-pioasm.sh /tmp/pioasm-rebuild`. The pinned SDK source and
BSD licence are distributed with the tool; hashes verified by
`npm run prepare:pioasm`.

## Remaining
Broader DMA/PIO rules, real board, IRQ controller, startup, hardware timing,
hardware capture and RTOS qualification remain open. The completed model
profile is deliberately narrower than the chip.


**#65 capture follow-up:** [PIO digital capture](pio-digital-capture.md) adds a bounded token-triggered input/RX waveform from actual SRAM with a same-board candidate. It does not add whole-chip PIO timing, free-running analysis or physical evidence.

**#66 exception follow-up:** [Machine ECALL and timer trap contract](machine-exception.md)
separates the explicit synchronous exception profile from the existing machine
timer profile. Actual MCAUSE/MEPC/MSTATUS, MRET and interrupt enable gating
are independently exercised. No broad privilege, external IRQ controller,
Thumb exception controller or physical latency claim.
