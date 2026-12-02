# Pico Embedded Systems Lab

**From CPU instructions to real-world embedded applications.**

[Open the lab](https://snowch.github.io/pico-embedded-lab/) · [Curriculum and technical roadmap](docs/roadmap.md)

A project-led embedded systems course for Raspberry Pi Pico 2 (RP2350), blending C, ARM and RISC-V assembly, and PIO. The intended browser-first workflow compiles locally on mobile and desktop, runs on a functional virtual board where supported, and ultimately exports hardware-ready UF2 firmware.

## Current implementation: first functional slice

The first lab uses the actual GNU assembler and linker compiled to WebAssembly, generating a real RV32I ELF in the browser. A single-core instruction emulator loads ELF segments in SRAM and executes machine code with observed registers and SIO GPIO0–31 register effects. The LED indicator is driven by those effects, not source matching or scripted results. Learners can change the program, run it or single-step it.

**Not a full RP2350 emulator:** the model starts at the linked program entry with SIO pin mux/pads assumed configured, not at reset. It has no boot ROM, flash execution, ARM, interrupts, physical timing, DMA, PIO, USB or other peripherals. The virtual ELF cannot be flashed. Physical builds, C and ARM toolchains are separate planned milestones. No hardware-validation claim is made.

## Develop

```sh
npm run prepare:tools
npm run prepare:reference
npm ci
npm run prepare:board
npm run prepare:arm
npm run prepare:firmware
npm run prepare:compiler
npm run prepare:pioasm
npm test
npx playwright install --with-deps chromium
npm run test:browser
npm run serve
# http://localhost:8000
```

The prepared toolchain is pinned to the RISC-V Assembly Lab source revision and copied into the static site alongside its corresponding sources and notices. GitHub Actions tests the real compiler and model before deploying to Pages. See [provenance](site/NOTICE.md).

See [foundation qualification, coverage and reuse plan](docs/foundation-qualification.md) for the independent instruction vectors, SDK register checks, browser matrix and hardware limitations.

The optional first virtual-board profile reuses a pinned Hazard3 CPU and a qualified reset/GPIO/timer subset. See [the virtual-board coverage and evidence plan](docs/virtual-board.md). Select the GPIO or timer programs in the lab; the reference SIO-only demo remains separately available. All builds still target the virtual program-entry harness, not a hardware firmware image.

The [physical firmware builder](https://snowch.github.io/pico-embedded-lab/firmware/) is implemented separately from the virtual board (available after the corresponding Pages deployment). See [software qualification, native comparator and physical evidence protocol](docs/physical-firmware.md). Physical execution remains unverified.

The [freestanding C course](site/course/) uses a separately qualified RV32 TinyCC WebAssembly build and real GNU linking/disassembly, with an explicit model-entry support stub. See [RV32 C and ISA qualification](docs/rv32-c.md).

[Peripheral model coverage](docs/peripherals.md) describes the tested ADC, PWM, UART0, I²C0 and SPI0 subsets, deterministic fixtures and limitations for the course's analogue, output, interface and storage labs.

[Advanced architecture coverage](docs/advanced-architecture.md) records the qualified DMA, PIO (including actual SDK pioasm WASM), two-hart model and machine-timer trap profiles.

[Communications and capstone coverage](docs/communications.md) records synthetic GNSS and modem transactions and integrated projects.

[ARM comparisons](site/arm/) use real GNU ARM assembler/linker/disassembler WASM and the pinned Cortex-M33 core for a narrow SRAM Thumb profile. See [qualification](docs/arm.md).
