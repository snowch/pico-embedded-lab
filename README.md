# Pico Embedded Systems Lab

**From CPU instructions to real-world embedded applications.**

[Open the lab](https://snowch.github.io/pico-embedded-lab/) · [Curriculum and technical roadmap](docs/roadmap.md) · [All labs](https://snowch.github.io/labs)

A project-led embedded systems course for Raspberry Pi Pico 2 (RP2350), blending C, ARM and RISC-V assembly, and PIO. The intended browser-first workflow compiles locally on mobile and desktop, runs on a functional virtual board where supported, and ultimately exports hardware-ready UF2 firmware.

## Current implementation and qualification

- [Course](https://snowch.github.io/pico-embedded-lab/course/): 73 canonical executable RV32 C, assembly and PIO labs across 17 modules (starting with Boot and startup); [ARM comparisons](https://snowch.github.io/pico-embedded-lab/arm/): five selected Cortex-M33/Thumb exercises.
- Genuine self-hosted WASM TinyCC RV32, GNU RV32/RV32IMAC and ARM assemblers/linkers/disassemblers, and SDK pioasm. Edited source produces real object/ELF bytes and real machine instructions execute on explicitly bounded functional models.
- All 73 RV32 course labs have separately SDK-linked physical-target candidate UF2 builds (shared source or explicitly designated physical serial replay, actual serial peripheral, analogue setup or actual IRQ / multicore launch). All five ARM comparisons and four additional baseline assembly experiments now have matched separate SDK-linked physical candidates (78 of 78 canonical labs, plus four baseline experiments). The independent SDK-backed assembly builder remains available.
- Obtain the complete learning runtime with **Prepare offline use**, then compile and run without a server or network. The canonical project JSON preserves C, assembly, PIO and virtual inputs.
- Each lab has visible hardware requirements and a [qualification matrix](site/coverage/). See [current scoped software acceptance and exact-main evidence](docs/final-software-acceptance.md), [physical validation queue (NOT TESTED)](docs/physical-validation-plan.md) and [historical release qualification](docs/release-qualification.md).

**Not a full RP2350 emulator or verified physical course.** Physical execution, real USB transfer, timing, power and external devices have not been independently observed. A model-entry ELF is not flashable. All 78 canonical and four baseline physical candidates exist; every connected-board acceptance row remains open. The bounded GPOUT0 configuration and PWM reset model is described in [clock/reset](docs/clock-reset.md); the broader boot ROM, flash execution, clock tree, interrupt controller, security and electrical/timing behaviors remain outside qualified model scope. The merged course and subsequent physical candidate batches are not described as complete against the mandatory dual-target gate.

The [foundational labs](docs/boot-and-startup.md) teach the actual program-entry instruction, stack setup, C/assembly/linking, section placement, loader initialization, physical UF2 transfer and the GPIO25 LED. The model does not execute ROM or physical boot.

The [FRAM journal lab](docs/fram-log.md) exercises actual bus writes, controller reset and record recovery without claiming physical power-loss durability. The [I²C OLED lab](docs/i2c-display.md) renders actual bus-written logical GDDRAM and builds a separate SDK physical candidate; the documented panel is not physically verified. The [PIO digital capture lab](docs/pio-digital-capture.md) plots actual token-triggered RX FIFO samples from SRAM; no calibrated time or physical signal is claimed.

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
npm run prepare:offline
npm test
npx playwright install --with-deps chromium
npm run test:browser
npm run serve
# http://localhost:8000
```

The prepared toolchain is pinned to the RISC-V Assembly Lab source revision and copied into the static site alongside its corresponding sources and notices. GitHub Actions tests the real compiler and model before deploying to Pages. See [provenance](site/NOTICE.md).

See [foundation qualification, coverage and reuse plan](docs/foundation-qualification.md) for the independent instruction vectors, SDK register checks, browser matrix and hardware limitations.

The optional first virtual-board profile reuses a pinned Hazard3 CPU and a qualified reset/GPIO/timer subset. See [the virtual-board coverage and evidence plan](docs/virtual-board.md). Select the GPIO or timer programs in the lab; the reference SIO-only demo remains separately available. The ordinary virtual build still targets the program-entry harness; the separate matched physical candidate button uses SDK startup and exports a different ELF and UF2.

The [physical firmware builder](https://snowch.github.io/pico-embedded-lab/firmware/) is implemented separately from the virtual board (available after the corresponding Pages deployment). See [software qualification, native comparator and physical evidence protocol](docs/physical-firmware.md). Physical execution remains unverified.

The [freestanding C course](site/course/) uses a separately qualified RV32 TinyCC WebAssembly build and real GNU linking/disassembly, with an explicit model-entry support stub. See [RV32 C and ISA qualification](docs/rv32-c.md).

[Peripheral model coverage](docs/peripherals.md) describes the tested ADC, PWM, UART0, I²C0 and SPI0 subsets, deterministic fixtures and limitations for the course's analogue, output, interface and storage labs.

[Advanced architecture coverage](docs/advanced-architecture.md) records the qualified DMA, PIO (including actual SDK pioasm WASM), two-hart model and machine-timer trap profiles. The [selected machine ECALL profile](docs/machine-exception.md) adds genuine synchronous trap entry, status and MRET observations while broad exceptions remain outside scope.

[Communications and capstone coverage](docs/communications.md) records synthetic GNSS and modem transactions and integrated projects.

[ARM comparisons](site/arm/) use real GNU ARM assembler/linker/disassembler WASM and the pinned Cortex-M33 core for a narrow SRAM Thumb profile. See [qualification](docs/arm.md).
