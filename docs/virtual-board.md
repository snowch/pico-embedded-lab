# M2 first virtual board vertical slice

Refs #3 / epic #1. This slice is dependent on M1 (#11); it is not a whole-chip emulator.

## Reuse and qualification

The pinned rp2350js Hazard3 CPU was tested on the exact same 40 upstream rv32ui programs as the baseline. At b0d4cd4494bf80ee5497934113276da66e73f954, 39 passed and `sltiu` failed case 8: the upstream code masked a **sign-extended** immediate to 12 bits instead of comparing its 32-bit unsigned representation. The reproducible one-line source patch changes `imm & 0xfff` to `imm >>> 0`. The original test now passes; no vector or expected value was modified.

The source-level review also found that the upstream whole-chip implementation presently initializes the generic GPIO pad to 0x36 (SDK RP2350 reset is 0x116), writes pad/control values without masks, does not gate GPIO output on ISO/OD in GPIOPin.value, and implements RESET_DONE as a constant. Its base peripheral fallback returns 0xffffffff or warns on unsupported accesses. For these reasons this slice reuses **only the CPU**, not its entire chip or boot ROM. The board bus is an explicit small, reviewable register subset. Evaluate mature peripheral implementations individually in subsequent milestones; do not assume correctness based on descriptive claims.

`npm run prepare:board` checks the exact upstream revision, archives the source into a disposable directory, applies the recorded patches and bundles the browser-only CPU entry point with pinned esbuild (same as the sister course). No server/CLI, boot ROM, ARM, or upstream device code is included. Fingerprints are verified. The bundle is ~68 KiB uncompressed, loaded only for the new board profile. Browser execution remains bounded to 2,000 instructions per UI run. Mobile device performance has not been measured.

## Program-entry profile contract

A fresh load resets the entire **model** deterministically: SRAM/BSS, CPU register file with stack at SRAM end, reset latches, pad isolation, mux, SIO latches, timer and traces. It starts directly at the ELF entry, not at hardware reset vector. Core 1 is not run. CPU/peripheral timing is assumed. The original M2 clock-register rejection has a bounded GPOUT0 follow-up; see [clock/reset](clock-reset.md). Other clock-tree registers remain rejected.

| Block | Qualified implemented subset | Not qualified / rejected |
|---|---|---|
| Hazard3 adapter | RV32I shared test set, unaligned and unimplemented operations fault; new code executes through the reused CPU | Compressed, M/A/Z extensions, CSR, architectural exceptions/interrupts, privilege, ARM, multicore |
| RESETS 0x40020000 | RESET +0, RESET_DONE +8, IO_BANK0/PADS_BANK0/TIMER0 bits; normal and XOR/SET/CLR writes; model acknowledges release immediately and resets the device state when asserted | Other reset block changes, WDSEL, real propagation timing |
| IO_BANK0 0x40028000 | GPIO0–31 CTRL +4+8*n, mask/reset from SDK; SIO FUNCSEL=5 or NULL=31, normal/alias writes | All other functions, override fields, STATUS, IRQ registers, high GPIO |
| PADS_BANK0 0x40038000 | GPIO0–31 +4+4*n, 9-bit mask/reset 0x116, ISO/OD gate pad drive; IE gates input, simple isolated/synthetic input and pull abstractions | Voltage selection, physical drive strength/slew, hysteresis, contention, electrical timing |
| SIO 0xd0000000 | CPUID, GPIO_IN, GPIO_OUT/OE + aliases; output driven only when reset releases, mux=SIO, ISO/OD clear, OE set | High bank, subword MMIO, contention, synchronizers, other SIO functions |
| TIMER0 0x400b0000 | TIMERAWH +0x24, TIMERAWL +0x28, PAUSE +0x30; 64-bit wrap and reset; one modeled tick per successful instruction after release | Real microsecond time, clock tree, alternate sources, latches, alarms, IRQs and hardware timing |

Other addresses and widths fault explicitly. External GPIO3 is an ideal level (low/high via the learner UI; floating available to fixture tests). Pin output takes precedence over external drive; contention not modeled. Timer is intentionally not expressed as hardware microseconds. These are documented **model semantics**, not physical conformance.

## Reference lessons

- Configure GPIO25 from isolated reset state; edit pad ISO and compare latch vs observed pin.
- Read a virtual GPIO3 switch and use a polling branch to drive GPIO25.
- Poll raw TIMER0 ticks, toggle the LED and vary the delay; compare trace frequency.

The existing editor/worker/controls and lesson selector are reused. Each program is complete for the model and shares setup; in-session edits are preserved across selection. Tests execute real GNU-generated ELF and require changed instructions and inputs to change observed state, not scripted effects. The browser tests exercise all three programs in four viewport/theme configurations and retain screenshots. This is a reference batch, not an approved final course design, mobile physical-device qualification or full M2 completion.

## Physical evidence protocol

Record the board revision/architecture, exact source and firmware hashes, SDK/compiler/picotool version, supply and wiring, expected output, and actual serial/LED/logic-analyzer observations. Use separate hardware evidence files, never substitute browser screenshots. First physical checks: known-good SDK blink, GPIO25 pad isolation and direction variants, GPIO3 with safe 3.3 V digital input (never 5 V), timer interval with an independent measurement. Do not flash the model ELF. Native/UF2 build pipeline and physical fixtures belong to M3.

### Remaining M2 gates
Review exact head and dependency PR; qualify device reset/clock-tree combinations and broader timer semantics; agree on reference design/lesson authoring; complete independent native/physical comparisons; add execution-worker separation and hardware-independent test protocol. Current profile is intentionally narrow.

### Review correction: zero-address transfers and timer observation (#14, #15)

The pinned Hazard3 core used numeric zero to mean no pending transfer. A second local source patch adds explicit pending state, including reset and state transfer, and uses it for jumps, taken branches, machine-mode returns and traps. The target is normalized to 32 bits. The program-entry harness intentionally does not map address zero: an ordinary `ret` with initial `ra=0` now retires at PC zero, and the subsequent fetch fails with the same diagnostic as the reference adapter. Shared assembled regressions verify link state, conditional paths and non-fallthrough; isolated decode tests also cover immediate BEQ/BNE/JAL at a test-only low PC, which cannot be reached by a relative transfer from the harness SRAM range. Compressed returns/jumps and MRET are separately tested on Hazard3.

The assembly timer lesson records actual effective GPIO25 transitions separately from the last 32 MMIO writes. A monotonic modeled instruction-tick clock timestamps the writes and transitions, the total persists when the bounded 16-transition timeline fills, and recent deltas show elapsed instruction ticks. Rebuilding the 64- and 128-tick variants with identical 2,000-instruction budgets demonstrates the actual observed count and interval. These units are modeled ticks, not physical microseconds, and the loop/write overhead affects the measured interval. The actual default/edit 2,000-instruction observations were 28/15 transitions and last intervals 69/132 modeled instruction ticks, respectively.
