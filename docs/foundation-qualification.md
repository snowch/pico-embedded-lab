# M1: Foundation qualification and emulator plan

Epic [#1](https://github.com/snowch/pico-embedded-lab/issues/1), milestone [#2](https://github.com/snowch/pico-embedded-lab/issues/2). Baseline: `633965a1520f583a88305ce268bf3cabd59ad816` (program-entry model).

## Reproduce

```sh
npm run prepare:tools
npm run prepare:reference
npm ci
npm test
npx playwright install --with-deps chromium
npm run test:browser
# Alternatively CHROMIUM_PATH=/usr/bin/chromium npm run test:browser
```

CI retains the report and screenshots in the **browser-evidence** artifact. Node tests use the actual pinned GNU WASM tools, not a host substitute. The upstream reference tests are fetched from [riscv-tests fbf2e997](https://github.com/riscv-software-src/riscv-tests/tree/fbf2e99730936310d54ed356467d2178d05d3328), under its retained license, and preprocessed with host `cpp`. Only the environment macros are replaced: the test programs compare expected values themselves and the harness reads their pass/fail register; machine mode setup, linker/trap handlers and privilege tests are not run. This is **40 RV32UI programs** of the 42 in the pinned `rv32ui/Makefrag`; `fence_i` (Zifencei) and `ma_data` (misaligned data behavior) are explicitly excluded. This is regression evidence, not certification.

SDK comparisons use [Pico SDK 2.3.1, 079c6f39](https://github.com/raspberrypi/pico-sdk/tree/079c6f39023649b154152db30f1d781e884879bc), `src/rp2350/hardware_regs/include/hardware/regs/{addressmap,sio}.h`. The SIO address, offsets and reset values are checked directly against those headers; CPUID indicates core 0. GPIO electrical behavior is not measured.

The pinned toolchain assets and corresponding source archive are checked against `tools/toolchain.sha256`. A fresh worker fetches the same-origin assembler and linker WASM on demand, assembles RV32I/ILP32, links SRAM ELF, returns bytes and diagnostics, and terminates on success, failure, timeout, cancellation or edit. The browser smoke asserts actual WASM response magic and real execution state. Screenshot captures and axe checks run at 1440 desktop light/dark and 360/390 phone-size light/dark configurations. This is Chromium viewport emulation, not iOS/Android-device validation. The baseline public Pages URL was separately loaded in Chromium on 2026-12-02; Build & run reached 2,000 instructions and LED ON. New branch Pages deployment requires merge; do not treat the baseline check as a deployment of this PR.

## Coverage matrix — program-entry model, not full chip

| Area | Currently supported | Evidence | Explicit omissions |
|---|---|---|---|
| ELF | ET_EXEC little-endian ELF32 RISC-V, RV32I/ILP32 flags, aligned entry in executable file-backed segment, SRAM bounds, disjoint PT_LOAD, zero fill | tests/elf.test.mjs, actual GNU link | Flash, boot ROM, relocations, permissions enforcement, differing VMA/LMA |
| CPU | LUI/AUIPC, JAL/JALR, six branches, integer loads/stores, RV32I arithmetic/logic/shift, x0, PC, single-core FENCE | tests/reference.test.mjs, tests/elf.test.mjs | System/ECALL/EBREAK, privilege, CSR/IRQ/trap entry, M/A/C extensions, ISA certification |
| Memory | 520 KiB contiguous SRAM at 0x20000000, 1/2/4-byte little-endian aligned access | tests/elf.test.mjs | Bank mapping, aliases, flash, contention, hardware access timing |
| SIO 0xd0000000 | CPUID +0x00 (core 0); GPIO_IN +0x04 (synthetic inputs or output latch); OUT +0x10, SET/CLR/XOR +0x18/20/28; OE +0x30, SET/CLR/XOR +0x38/40/48 | tests/sdk.test.mjs, tests/core.test.mjs, browser traces | GPIO_HI, other SIO regs, subword MMIO, input synchronizers, pin electrical effects/mux/pads assumed |
| GPIO 25 LED | Model observes OUT & OE bit 25; executes store rather than interpreting source | browser test changes SET to CLR and checks trace/LED | Physical board/test measurements, pin contention, pad settings |
| Error handling | Unsupported instructions/unimplemented MMIO/misalignment stop with diagnostic, no unsupported instruction writeback; last observed state retained | tests/elf.test.mjs, browser fault case | Architectural exception dispatch and precise hardware trap causes |
| Time and debug | Step or bounded 2,000-instruction run, PC, selected registers and 32 most recent MMIO writes | browser tests | Wall-clock/cycle equivalence; uninterrupted/worker-based execution, breakpoints, full disassembly, memory view |
| Build and deployment | Static browser worker, real GNU ELF, assembly error and cancellation | browser tests and Pages baseline smoke | C/ARM/PIO compiler, object/disassembly/export UI, SDK start/UF2, offline, physical device/network tests |
| All other RP2350 peripherals | Unsupported | fail-closed address handling | Resets/clocks, IO_BANK0, PADS_BANK0, timers, UART, ADC, PWM, I²C, SPI, DMA, PIO, multicore, USB, etc. |

Every physical-board entry is **not tested**. Simulated observations are not electrical measurements, execution timing/power, or proof of flashability.

## Reuse decision before broader implementation

Source-level screening, not an integration or performance benchmark. All candidates are MIT licensed; retain exact license and provenance if incorporated.

| Candidate inspected | Core / privilege | Peripherals / integration | Status and test obligations |
|---|---|---|---|
| [c1570/rp2350js @ b0d4cd44](https://github.com/c1570/rp2350js/tree/b0d4cd4494bf80ee5497934113276da66e73f954) | TypeScript Hazard3 RV32 incl compressed and CSR/trap code under src/riscv; M33 under src/cortex-m33; limitations in privilege and reservation semantics | src/rp2350.ts, gpio-pin.ts, sio_rp2350.ts, peripherals/io_rp2350.ts, pads_rp2350.ts, DMA, PIO, timers, serial devices; bootroms, clock, save-state and existing web demo | Best next spike because chip-specific implementation and browser-friendly JS; upstream documents missing timer/system interrupts, GPIO differences, unimplemented bus faults and timing inaccuracies. Inspect unknown-address handling and restrict exposed coverage. Test pinned core against same ISA fixtures and SDK register/reset comparison before adoption; no benchmark measured here. |
| [sysprog21/rv32emu @ 9dbff65c](https://github.com/sysprog21/rv32emu/tree/9dbff65c4d6a40d64d3bbb38f4c5a20d6e885e24) | C99 RV32IMAFC and several Z extensions, system and user modes; test suite and optional JIT | Browser WASM build, generic ELF/system emulation, not RP2350 bus/GPIO; requires board adaptation | Strong ISA/reference option; test a no-SDL embeddable worker and memory/interrupt interface if rp2350js fails. No native-to-browser performance comparison yet. |
| [cnlohr/mini-rv32ima @ 84858f58](https://github.com/cnlohr/mini-rv32ima/tree/84858f58cb41899705e2ff2d6ee3b2d5c0795bfe) | Compact C, RV32IMA/Zicsr, generic CLINT, partial privilege; A/FENCE stub limitations, no compressed support | Easy C-to-WASM candidate, no RP2350 devices, generic MMIO hooks | Useful comparison, poor fit for SDK and multicore without substantial missing work; no browser benchmark yet. |
| Current project | Small readable tested RV32I core, no interrupt/privilege | JS, simple SIO and ELF loader, easy trace but no bus separation | Keep as regression baseline, not plan to hand-write a larger Hazard3 or ARM core before testing reuse. |

Prioritize a pinned, **actual rp2350js integration spike** as the next implementation slice (M2). It must preserve the current browser compilation and supported behavior and pass exact SDK reset/mux/pad, GPIO input/output, unsupported addresses and timing tests. Never advertise upstream features merely because the README says implemented. Measure build size, step throughput and memory on representative phone and desktop; record gaps before adoption. Avoid introducing upstream CLI, servers, or GDB/MCP dependencies into the browser bundle.

## Architecture boundaries for M2+

- **Build profiles:** common source/editor, independent emulator/program-entry and SDK physical build targets. Share assembler/linker and eventually objdump; worker returns objects/ELF/diagnostics from real tools. Never export model ELF as UF2. Port sister course `site/pico2/build-worker.js`, `uf2.js`, `tools/prepare-pico2-runtime.py` and notices on M3.
- **Loader:** `loadElf(bytes, ramBase, memory) -> entry` currently validates then fills RAM. Separate flash/boot loader contract later; do not silently accept other target/ABI.
- **CPU adapter:** reset or load-entry, step returning PC/instruction and architectural state, bounded run and fault. CPU backend accesses memory through a bus; never inspect learner source or UI.
- **Bus/peripherals:** explicit address, width, read/write, reset, snapshot; deterministic trace records PC/address/width/value/state. Use SDK headers to test register maps, masks, aliases, reset and side effects; unsupported addresses fail explicitly within qualified profiles.
- **Clock/board:** deterministic scheduler advances specified modeled ticks; virtual devices set/observe pin state through mux/pads and device interfaces, not source matching. Document timing assumptions and electrical abstraction.
- **Execution worker:** command IDs and events (load, step, run budget, pause, reset, set input, snapshot); terminate on cancellation or stale revision. UI reads observed snapshots/traces; no CPU logic in lesson data.
- **Test adapters:** same ISA vectors and MMIO cases for baseline and candidate; separate native fixture protocol and physical results. Never merge a candidate that silently weakens fail-closed behavior.

## Remaining gates

M1 needs independent review of the proposed head and CI; Pages after approved merge. M2–M9 remain open with explicit dependencies. No physical Pico 2 is available in this run; board qualification requires independently recorded board revision, firmware hash, target, SDK/compiler, setup, expected and measured output. Mobile hardware/browser compatibility and performance claims remain pending physical devices.
