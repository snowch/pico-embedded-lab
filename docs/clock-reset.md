# RP2350 clock/reset and link-image scope — #66, batch 1

**Preview; no physical board observations.** This is a program-entry model
and an independently SDK-linked candidate, not RP2350 boot ROM emulation
or execution of SDK startup in the model. The first three foundation
experiences are unchanged.

## Functional subset and reference

The pinned Pico SDK 2.3.1 (commit 079c6f39023649b154152db30f1d781e884879bc)
RP2350 register headers [clocks.h](https://github.com/raspberrypi/pico-sdk/blob/079c6f39023649b154152db30f1d781e884879bc/src/rp2350/hardware_regs/include/hardware/regs/clocks.h),
[addressmap.h](https://github.com/raspberrypi/pico-sdk/blob/079c6f39023649b154152db30f1d781e884879bc/src/rp2350/hardware_regs/include/hardware/regs/addressmap.h),
[resets.h](https://github.com/raspberrypi/pico-sdk/blob/079c6f39023649b154152db30f1d781e884879bc/src/rp2350/hardware_regs/include/hardware/regs/resets.h)
and [pwm.h](https://github.com/raspberrypi/pico-sdk/blob/079c6f39023649b154152db30f1d781e884879bc/src/rp2350/hardware_regs/include/hardware/regs/pwm.h)
define the addresses, offsets, masks, reset values and selected source values.
The reference tests read these independent headers, not the model.

| Register | Implemented subset | Explicit limits |
|---|---|---|
| CLOCKS 0x40010000 +0 CTRL | Reset 0, AUXSRC 0 (PLL_SYS)/8 (clk_sys)/11 (clk_ref), ENABLE bit 11, read-only ENABLED bit 28 | ENABLED follows ENABLE immediately; no actual clock source availability, glitch/settling, KILL, NUDGE, PHASE or DC50. Change source only when disabled; reject unsupported values and writes to unsupported bits. |
| +4 DIV | reset 0x00010000, 16.16 integer/fraction; integer 1–65535 | Reject zero-integer encoding (silicon encodes max+1); no cycle or waveform generation. |
| +8 SELECTED | RO hardwired value 1 (no glitchless SRC mux) | Not the AUXSRC value; write rejected. |
| APB aliases | XOR/SET/CLR writes to supported fields, aligned word accesses only | Alias reads and all other CLOCKS addresses fault. |
| PWM reset | RESET SET holds PWM, RESET_DONE bit 16 low, PWM MMIO faults; RESET CLR releases, RESET_DONE bit high, TOP reset 65535 | Immediate completion in model, no reset propagation timing; independent GPOUT0 state retained. |

The starter configures only an inactive GPOUT0 generator, choosing clk_sys
and a 4.5 fixed-point divider. Actual compiled C stores the real register
readbacks into a bounded 10-word array (nine readbacks and a completion flag). It writes PWM slice 0 TOP=123,
asserts PWM reset, releases it, reads TOP=65535 and confirms the clock
divider is unchanged, then disables GPOUT0 and restores its prior
configuration. Edit the integer divider to 8. The model result is 4 or 8,
not a measured frequency; invalid divider returns 0xffffffff.
Other clock slices, PLLs, source frequencies, clock tree, reset propagation,
whole-system reset and GPIO clock outputs are intentionally not modeled.

## Physical candidate and separate startup evidence

Only a standalone non-wireless Pico 2 with no external GPIO connection:
GPOUT0 has no pin mux in this firmware, no system/USB/PLL clock changes,
and PWM is intentionally reset. SDK startup is real candidate code, not
run in the virtual board; actual register waits are bounded. USB reports
actual result from register readbacks (expected 4 or 8, failure 0xffffffff).
No physical clock, PWM, USB, reset timing or boot observation has been made.

The existing sections-layout and memory-layout labs compare actual linked
model and SDK ELF metadata. Model VMA and LMA are both SRAM (loader loads
initial words and zero-fills NOBITS, then sets PC). In the SDK ELF, initialized
writable data has SRAM VMA but flash LMA; actual UF2 carries the load bytes.
The physical .bss symbol has no initial file payload. The UI derives each
file-backed section LMA from matching file offset and address in PT_LOAD,
and reads the named initial word from actual ELF bytes. Native objdump
independently verifies .data addresses and offset; native picotool verifies
UF2 bytes, including actual load-image word 12. None of this executes ROM,
XIP flash, SDK initialization or a physical reset. Real user transfer and
connected board remains the final #16/#24 gate.

Second #66 batch: see [selected machine ECALL and timer exception scope](machine-exception.md).
Broad clock tree, full exception controller, full-chip timing and physical
boot/flash simulation remain deliberately deferred.
