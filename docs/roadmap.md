# Course and emulator roadmap

## Learning outcomes

Learners should be able to:
- Trace a complete embedded program from source, compiler/assembler, linker and startup through machine instructions to physical hardware.
- Configure and inspect memory-mapped peripherals; explain GPIO mux, pads, direction, output, input, interrupts and bus transactions.
- Choose between bare-metal C, SDK C, CPU assembly and PIO assembly based on clarity, timing, performance and maintenance.
- Use ARM Cortex-M33 and Hazard3 RISC-V on the same RP2350, comparing selected equivalent programs, ABIs, code size and measured behaviour.
- Design state machines, bounded buffers, event-driven firmware, DMA pipelines, concurrent and real-time systems.
- Work with sensors, actuators, displays, wired serial interfaces, GNSS and cellular modems; handle errors and intermittent connectivity.
- Measure and distinguish functional observations, simulated time and actual hardware timing/power. Debug using actual registers, memory and disassembly.
- Build, flash, validate and independently extend complete embedded applications.

Recommended preparation: basic programming experience in C or another language. The RISC-V Assembly Lab introductory modules are recommended, not required, for new assembly learners; all Pico labs provide self-contained local bridging explanations. Optional deep links teach instructions, registers, stack and ABI, while Pico focuses on embedded boot, firmware and peripherals.

## Curriculum (78 canonical labs in the current preview; expand by learning objective rather than quota)

| Module | Projects | Language emphasis |
|---|---|---|
| 0. Boot and startup | Reset/ROM vs ELF entry, stack and main | RV32 assembly, C |
| 1. Source to silicon | Compile/assemble/link, sections, data/BSS, UF2, ABI and ISA comparisons | Both |
| 2. Digital I/O | Onboard LED, button, binary counter, traffic light | Both for basic operations; C state machine |
| 3. Time and events | Stopwatch, reaction timer, debounce | Both, interrupts |
| 4. Analogue inputs | Thermometer, light meter | C, fixed-point comparison |
| 5. Output | Dimming, servo, audio tone | C and register-level assembly |
| 6. Wired buses | UART terminal, I²C sensor/OLED, SPI display | C, selected assembly |
| 7. Memory and storage | Ring buffer, checksum and external FRAM record recovery | C, layouts, bounded storage semantics; physical retention pending |
| 8. DMA | Waveform capture and streaming | C, CPU overhead comparison |
| 9. PIO | Addressable LEDs, logic analyser | C host plus PIO assembly |
| 10. Multicore | Producer/consumer and signal processing | C, targeted atomics |
| 11. Runtime | Cooperative scheduler, deadlines | C and assembly context switching |
| 12. Performance | Audio synth and fixed-point DSP | C/compiler output, selected assembly |
| 13. GNSS | Parse NMEA, fix validity, UTC/time, position display | C, UART, checksums, buffering |
| 14. Cellular and telemetry | Modem serial state machine, registration, reconnect, authenticated telemetry to a practice endpoint | C; virtual modem then optional regional LTE-M/NB-IoT-capable module and SIM |
| 15. Systems integration | Scope, environmental station with GNSS and cellular uploads | Mixed languages |
| 16. Embedded AI | Sensor classification and quantised inference | C and targeted kernels |

The foundational prerequisite order is 0.1 reset/first instruction, 0.2 stack/main, 1.1 compiling/assembling/linking, 1.2 sections/Flash/SRAM, 1.3 initialising data/BSS, 1.4 UF2 transfer, then 2.1 onboard LED (with ABI and ISA comparisons following the Module 1 prerequisites). See [the detailed seven-lab plan and boundaries](boot-and-startup.md).

GNSS is receive-only in the proposed exercises; external modules are not built into Pico 2. Use synthetic coordinates in the virtual exercises and avoid recording personal location without consent. Cellular labs should teach network compatibility, SIM provisioning, authentication, encrypted transport, retry/backoff, offline buffering, and modem power-supply requirements; no real SIM or network required for browser exercises. Physical module selection must check UK network/module compatibility. The advanced integrated project should be a location-aware environmental monitoring station using synthetic or consented test locations.

## Technical milestones and acceptance gates

These are intended objectives, not current full-chip support. See the [exact-main acceptance reconciliation (#60)](roadmap-acceptance-audit.md) for verified subsets, remaining software/owner decisions and physical-only gaps. Owner sequencing #27 supersedes the original hardware-before-material ordering: reviewed software previews first, actual connected-board testing last.

1. **Current:** real RV32I assembler/linker in WebAssembly, SRAM ELF load, actual integer execution, SIO outputs and input model, bounded step/run, trace and LED. This is a functional post-setup slice, not full hardware.
2. Pin and validate the shared build worker and toolchain; reuse editor/runner conventions, mobile layout, independent browser tests and source provenance from RISC-V Assembly Lab.
3. Implement real RP2350 peripheral register map for resets, clock tree, IO_BANK0, PADS_BANK0, SIO and timers, with reset values and deterministic virtual inputs. Add explicit unimplemented-register failures. Differential tests against SDK and physical board.
4. Reuse the existing RV32 SDK runtime/linker/UF2 pipeline; validate actual UF2 loading on a Pico 2 and separate simulator-vs-hardware qualification. Add supported startup execution and flash semantics; do not call a model-only ELF flashable.
5. Evaluate and pin an RV32 C WASM compiler (existing TinyCC is RV64); compile and link actual source and disassemble instructions. Cross-check with native Pico SDK builds. No server dependency.
6. Add RV32 M/A/C and required privileged functionality, IRQs, exception/CSR behaviour; qualify with ISA tests, then ARM Cortex-M33/Thumb-2 emulator and toolchain (reuse sister course where possible). Evaluate existing permissively licensed emulator cores before extending instruction sets. Model only selected architecture at a time, consistent with RP2350.
7. Expand UART, PWM, ADC, SPI, I²C, then DMA, PIO, multicore support based on curriculum needs. Add virtual sensors/displays and serial GNSS/modem fixtures. Explicit per-device coverage and deterministic simulation; no unsupported timing claims.
8. Establish offline, worker isolation, memory-reclamation, editor project persistence and source exports for mobile and desktop. Keep tool downloads lazy and self-hosted.
9. Add independent physical-board test protocol and hardware-in-loop evidence for selected labs; track simulator/board status separately. Only then expand course material in batches.

## Lesson contract

One complete runnable program and a meaningful edit, question, observed result and explanation. Pair code with a compact hardware diagram. Show actual source and machine data, no fabricated outputs. Use language comparisons only when they teach something. Keep run controls by the editor, labels explicit, no hidden prerequisites and mobile-first layouts. No Mermaid for lesson outcomes. Every lesson must have reproducible checks, and clearly distinguish supported simulation, physical hardware and unverified functionality.

## References

- RP2350 datasheet: https://datasheets.raspberrypi.com/rp2350/rp2350-datasheet.pdf
- Pico SDK: https://github.com/raspberrypi/pico-sdk
- RISC-V Assembly Lab: https://github.com/snowch/riscv-assembly-lab
- Pico 2 existing browser firmware builder: https://github.com/snowch/riscv-assembly-lab/tree/main/site/pico2


## Mandatory cross-cutting gates (owner clarifications #16 and #17)

A lab is not fully qualified solely because its virtual starter and challenge pass. Record separately: browser-local toolchain, offline fresh build, virtual result, physical-target candidate and independent connected-board observations. Physical and virtual profiles may share source but must identify target-specific startup, external devices and fixture substitutions. Model-only ELFs are not flashable. Every lab shows virtual/physical hardware requirements before the experiment, variant, components, wiring where supported, setup and unverified evidence. Missing matching physical profiles remain open, not silently simulated.

The [final scoped software acceptance reconciliation](final-software-acceptance.md), [physical validation queue (NOT TESTED)](physical-validation-plan.md), and generated [per-lab matrix](../site/coverage/index.html) are the current evidence overview. Historical snapshots remain in the [release qualification ledger](release-qualification.md).
