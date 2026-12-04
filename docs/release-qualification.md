# Consolidated release qualification / open gates

This is a software implementation review, not acceptance of the complete physical course. See epic [#1](https://github.com/snowch/pico-embedded-lab/issues/1), mandatory offline dual target [#16](https://github.com/snowch/pico-embedded-lab/issues/16), hardware setup contract [#17](https://github.com/snowch/pico-embedded-lab/issues/17). The learner-facing [qualification matrix](../site/coverage/index.html) derives every row from canonical lesson metadata. It marks every connected board result **not tested**.

## Current reviewed deployed software summary (2026-12-04)

Exact deployed main `53469808e3814c55db865b93b4e224b8e92219e0` ([test/native/Pages 47316004576](https://github.com/snowch/pico-embedded-lab/actions/runs/47316004576)): 78 canonical (73 RV32 + 5 Thumb), four standalone assembly experiments, **82 profiles**, all with candidate firmware. 129 Chromium passes / 27 deliberate skips, 82 actual independently origin-denied starter/edit pairs, 164 actual pairwise-distinct-by-edit candidate UF2 builds, 328 diagnostic records, 664 layouts, 88 wired checks, 179 native GCC cases, ten ARM native model cases and 165 native candidate comparisons (164 paired + FRAM read-only). **Zero connected-board passes.** See [current final software acceptance](final-software-acceptance.md), [exact-release artifact provenance](evidence/main-5346980/provenance.json) and [physical qualification queue (NOT TESTED)](physical-validation-plan.md). The reconciliation requires independent review and separate deployment; original software snapshot data is unchanged.

## Historical reviewed deployed software summary (2026-12-03)

Reviewed main `32122bcbf8b85717381518d62186328558bf1ae0` ([test/native/Pages run 47196480137](https://github.com/snowch/pico-embedded-lab/actions/runs/47196480137)) has **73 canonical (68 RV32 + 5 Thumb) and 4 standalone assembly screens**, all 77 with candidate SDK firmware and original-code guides. Hosted 124 browser passes / 24 deliberate skips, 77 real browser-context-offline starter/challenge pairs, 154 distinct-by-edit candidate UF2s, 308 diagnostic records, 624 responsive configurations. Independent native GCC/ARM model cases and same-ELF picotool comparison evidence retained. **Zero connected-board passes.**

See [#60 acceptance reconciliation](roadmap-acceptance-audit.md) and [immutable exact-main artifact records](evidence/main-32122bc/provenance.json) for each milestone, open gap, scope and next priority. The historical browser-context-offline record is not independent origin-denial evidence: #61 identified potential service-worker fallback; #62 tested bounded recovery and actual origin-denied cache failure/repair. #60 strengthens the all-pair and learner tests to independently deny origin requests. The reviewed exact-head/merged CI will establish that newer test scope. #63–#66 track remaining software/owner decisions; attached-board #24 remains last.

**All sections below are chronological historical snapshots**, not current profile counts or present review state. They retain original evidence and limitations rather than reclassifying prior work.

## Delivery and dependencies

| Milestone | PR | Qualification evidence / open boundary |
|---|---|---|
| M1 foundation | [#11](https://github.com/snowch/pico-embedded-lab/pull/11) | [Hosted CI](https://github.com/snowch/pico-embedded-lab/actions/runs/46926332273), reference RV32I tests, actual GNU WASM and browser smoke |
| M2 board | [#12](https://github.com/snowch/pico-embedded-lab/pull/12) | [CI](https://github.com/snowch/pico-embedded-lab/actions/runs/46926334399), reused Hazard3 CPU, documented GPIO/reset modeled timer; no complete clock tree or physical conformance |
| M3 UF2 | [#13](https://github.com/snowch/pico-embedded-lab/pull/13) | [CI](https://github.com/snowch/pico-embedded-lab/actions/runs/46926291723), independent SDK-native build and exact picotool packaging, no observed flash/LED/serial |
| M4 C and ISA | [#18](https://github.com/snowch/pico-embedded-lab/pull/18) | [CI](https://github.com/snowch/pico-embedded-lab/actions/runs/46932343161), actual TinyCC RV32 ELF, 19 RV32M/A/C tests and native GCC comparison |
| M5 peripherals | [#19](https://github.com/snowch/pico-embedded-lab/pull/19) | [CI](https://github.com/snowch/pico-embedded-lab/actions/runs/46933434833), ADC, PWM, ideal UART, I²C, SPI subsets; synthetic external devices and no electrical timing |
| M6 advanced | [#20](https://github.com/snowch/pico-embedded-lab/pull/20) | [CI](https://github.com/snowch/pico-embedded-lab/actions/runs/46933438257), DMA SRAM, real pioasm, PIO0 SM0, deterministic dual-hart and machine timer trap |
| M8 communications | [#21](https://github.com/snowch/pico-embedded-lab/pull/21) | [CI](https://github.com/snowch/pico-embedded-lab/actions/runs/46933849752), synthetic chunked NMEA, modem, systems/AI; no real network or encrypted transport |
| M7 ARM | [#22](https://github.com/snowch/pico-embedded-lab/pull/22) | [CI](https://github.com/snowch/pico-embedded-lab/actions/runs/46934113481), real GNU ARM WASM and separate Cortex-M33 core, ten native ARM cases; no ARM bootable SDK image |
| M9 product/quality | Consolidated main-target PR | No intermediate merge required. Review the entire stack in one diff and exact-head hosted CI. |

## Runtime and offline lifecycle

After preparing the pinned assets, `npm run prepare:offline` creates a release manifest of runtime, course content and tools, keyed by SHA-256. No WASM download is triggered until a build or explicit offline preparation. The service worker verifies every fetched runtime asset by integrity before caching; failed installation deletes that incomplete release, keeping any active prior version. A new release waits until the previous one is no longer in use. Failed initial preparation is retryable while online. Browser storage can be evicted; reconnect and prepare again if resources are unavailable. Large corresponding GNU/TCC/PIO source archives are online provenance downloads, not needed for the offline learner workflow. No remote compiler, CDN or runtime API.

The freestanding RV32 course has distinct cancellable build and bounded execution workers; state snapshots contain observed registers, traces, virtual peripheral views, not source-derived result guesses. Workers are terminated after build, edit, cancellation, timeout, switching lessons, or leaving the page; the execution worker persists only for a paused program. The baseline and ARM models run small fixed budgets on the page thread; their toolchains compile in disposable workers. No memory footprint or actual mobile device performance measurement is claimed.

Drafts persist locally, and the course exports/imports a versioned bounded JSON source project with C, assembly, PIO and virtual inputs. No external data is uploaded. On browser profiles lacking persistent storage, drafts may be lost; export before clearing site data. Chromium desktop/light-dark and 360/390px mobile viewport tests exercise real tools, screenshots, accessibility checks, source changes, diagnostics, downloads, cancellation, and offline fresh workers. Real Android/iOS browsers, file transfer and performance remain unverified.

## Candidate physical profiles (not hardware qualification)

51 of 62 RV32 course labs have candidate builds. Their actual source is compiled with TinyCC RV32 WASM; GNU ld links with the same pinned Pico SDK runtime as M3, and the sister-course UF2 packager generates the physical image from the physical ELF. The physical wrapper invokes the edited program once, then reports its actual return register as hex over SDK USB serial. Download the full physical C including wrapper, companion assembly where applicable, object, ELF and UF2. PIO uses the editable source and actual pioasm-generated header; never use a model ELF for flashing. The 102 candidate starter/edit UF2 files are compared byte-for-byte with official native picotool on the identical physical ELF, not a hardware run.

- `shared`: CPU/SRAM, GPIO, timer polling, DMA SRAM, PWM, PIO and related algorithm labs with source shared between the profiles. Timing differences remain unqualified. No servo or speaker attached; waveform examples exercise the GPIO25 onboard LED output, not real audio.
- `analog`: actual ADC setup with physical analogue inputs (3.3 V potentiometers, or onboard temperature sensor); real values differ from fixed virtual fixtures. ADC3 on Pico 2 is VSYS/3. Do not claim the illustrative temperature formula is calibrated. A scope buffer is not an acquisition-rate measurement.
- `replay`: UART digit parsing, GNSS and practice modem algorithms use board-side synthetic C fixtures offline; local chunk gaps count polls, not physical serial timing. The learner algorithm is shared; this does not exercise external UART, GNSS, radio, authentication or network. Starter and challenge of each replay body separately execute with the real C compiler in the virtual CPU to verify expected return values (not physical transport).

**Not implemented** matching physical profile: machine timer IRQ, UART terminal, I²C sensor/NACK, SPI storage/read, all three multicore labs, station-sensor, station-storage, all five ARM comparisons (at the original consolidated #23 scope; see the assembly batch below). Do not flash their SRAM ELFs or connect a device based on assumed virtual fixture addresses. Real external module selection, protocol/electrical qualification, physical multicore startup/IRQ, and ARM boot-image support were follow-up engineering work at #23. SDK C support is currently a small pinned-runtime wrapper with freestanding code, not a general browser Pico SDK C project compiler.

## Hardware setup

Every canonical course and ARM lab and baseline model has explicit visible virtual and physical setup metadata. Qualified pin assignments for the *candidate wiring instructions* were checked against the official [Pico 2 pinout](https://datasheets.raspberrypi.com/pico/Pico-2-Pinout.pdf) and [Pico 2 datasheet](https://datasheets.raspberrypi.com/pico/pico-2-datasheet.pdf), section 2: GPIO25 onboard LED; GPIO0/1/2/3 header pins 1/2/4/5, GND 3, 3V3(OUT) 36, ADC0/1/2 GPIO26/27/28 header pins 31/32/34 and AGND 33. Button and LED/potentiometer wiring is given as a table and diagram. ADC digital receiver/pull disable matches `adc_gpio_init` in SDK 2.3.1. Use the non-W Pico 2 only; never 5 V on GPIO. Actual physical circuit assembly remains untested. External devices without verified physical profiles are explicitly unavailable rather than assigned guessed BOMs.

## Connected-board acceptance: pending

The physical firmware evidence protocol in [physical-firmware.md](physical-firmware.md) is the procedure. For each candidate, log the exact head and source, ELF and UF2 SHA-256, SDK/toolchain, board variant/revision, host/browser/OS, wiring and supply, offline transfer method, actual serial transcript or independently observed LED/device output, separate timing/power instrumentation if required, and result. Successful transfer or expected output is not proof of execution. Test desktop and at least a supported phone workflow where feasible, with preinstalled OS mass storage and serial tools. No WebUSB/Web Serial support is claimed. Use the template below for each starter and challenge:

| Lab/profile | Commit and SHA256s | Board/OS/browser | Offline transfer | Actual observed result | Physical status |
|---|---|---|---|---|---|
| Example (unexecuted) | pending | pending | pending | none | NOT TESTED |

The original consolidated release does not close #16 or #17: 67 virtual labs were implemented, 51 physical candidates existed, 16 matching candidate profiles were missing, and **zero actual board tests** were recorded. The remaining setup/physical tests, broader emulator capabilities, independent exact-head review, and post-review Pages deployment are explicit gates.

## #24 physical assembly counterpart batch

Five ARM comparison labs and the four additional root assembly experiments now build separate matched RP2350 physical candidates from the same edited instruction sources (56/67 canonical candidates, four additional baseline candidates). ARM uses the actual pinned native Pico SDK 2.3.1 ARM Secure runtime with GNU Thumb WASM assembly/link/disassembly; its separate startup wrapper converts the terminal model hold loop to an ABI-compatible return, captures the real r0 hex value and reports it using SDK USB serial. RV32 baseline uses the existing SDK runtime and preserves the model code; the SIO-only starter gains physical gpio_init and the timer gets an explicit 10 ms per delay unit visibility adapter (64 → nominal 640 ms, 128 → nominal 1,280 ms). The model remains instruction-tick based and physical timing is unmeasured.

See [assembly candidate engineering and evidence](physical-assembly.md). Eighteen physical starter/edit artifacts (five ARM + four additional RV32, two variants each) were independently assembled/linked with the native SDK; their architecture, startup and actual disassembly were inspected, and the browser ELF's candidate UF2 is byte-identical to official picotool conversion. No claim of byte-identical native and browser ELFs or connected-board execution. Eleven RV32 canonical physical counterparts are still missing: machine timer IRQ, UART terminal, I²C sensor/NACK, SPI read/storage, three multicore labs, station sensor/storage. #16/#17/#24 stay open.

## #24 physical serial/station counterpart batch

Seven further RV32 labs now have physical candidate builds: UART terminal,
I²C sensor/NACK, SPI read/log, and station sensor/storage. This brings the
candidate coverage to 63/67 canonical labs plus the four additional assembly
experiments. The four still missing are machine timer IRQ and three multicore
labs. Actual connected-board evidence remains zero. See
[physical serial engineering notes](physical-serial.md) for the separate
physical source, wiring, expected outcomes and evidence boundaries. The native
SDK runtime includes actual UART, I²C and SPI driver paths, not synthetic
transport replay. Packaging comparisons apply to the same browser-linked ELF,
not execution or equivalence to the virtual fixture.

## #24 physical machine timer and multicore counterpart batch

The final four canonical profiles add the real RP2350 machine timer IRQ
and three multicore experiments. Every one of the 67 canonical labs and
four baseline experiments now has a separate SDK-linked physical candidate.
The physical timer assembly overrides the SDK weak machine-timer vector
with a strong SRAM-resident handler; it does not overwrite the SDK mtvec or
USB external IRQ dispatch. The multicore profile uses SDK core-1 launch,
actual hardware core IDs, fences and the actual AMO instruction where
applicable. Exported physical C and assembly reflect the actual build.
See [physical concurrency engineering notes](physical-concurrency.md).
All connected-board acceptance rows remain explicitly untested.

## #28 miniature oscilloscope preview

Two progressive, matched RV32 labs follow the existing four-channel
`scope-buffer` prerequisite. There are now 69 canonical labs (64 RV32
and five ARM) with SDK-linked physical candidates, plus four assembly
experiments. The real compiled polling and FIFO/DREQ DMA programs acquire
one ADC0 time-series into a named SRAM buffer, calculate span and threshold
crossing; the plot reads that buffer, not fixture values. The physical
candidate generates a safe on-board PWM waveform via a resistor divider,
acquires the real ADC and exports a complete USB serial record for offline
plot import. No board execution or calibrated instrument claim follows
from build, simulator or packaging tests. See [scope engineering and
acceptance](oscilloscope.md).

## Expanded exact-main offline software audit (#16, #24, #27)

On the merged main revision `d0c465f6deebedf89e9215293d4dd6f95808b7c9`
(shared course UI and oscilloscope batches), a cold, verified service-worker
cache in Chromium was disconnected from its local server. All 69 canonical
and four baseline starter/challenge pairs ran using the genuine WASM
compiler/assembler and functional model. The canonical edited exercises
passed their complete model challenge checks; baseline variations changed
the actual LED state or modeled timer interval. All 146 candidate UF2 files
were genuinely rebuilt offline, had the correct RP2350 architecture family
and each changed-source pair had distinct SHA-256 bytes.

[Exact-main per-lab evidence and UF2 hashes](evidence/main-offline-d0c465f.json).
This is **73/73 browser software/artifact pairs**, not 73 hardware passes.
The full starter/challenge matrix is now a persistent hosted CI test with
a JSON evidence attachment. Continue exact-head main visual, UX and
software validation after review of the remaining content batches; only
the final connected-board task can qualify observed physical operation,
electrical behavior and timing. All physical board rows remain NOT TESTED.

## Module 0 / seven foundational topics (#42)

The proposed curriculum adds four canonical RV32 labs and reorganises three existing IDs without deleting previous learning outcomes. Current preview scope: 68 RV32 + five Thumb canonical labs, plus four original assembly experiments; 73 canonical SDK-linked candidates and four additional assembly candidates. The browser matrices cover 77 starter/challenge pairs and 624 responsive configurations. See [boot/startup engineering, official references and qualification boundaries](boot-and-startup.md). The first-instruction, stack and section observations are SRAM program-entry evidence, never boot ROM or physical measurements. Actual connected-board acceptance remains zero / NOT TESTED.
