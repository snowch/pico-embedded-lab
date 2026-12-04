# Final scoped software acceptance reconciliation — #10 / #29

**Reviewed deployed reference:** `53469808e3814c55db865b93b4e224b8e92219e0`
([exact main 47316004576](https://github.com/snowch/pico-embedded-lab/actions/runs/47316004576):
test, native-firmware and Pages deployed successfully). This is the complete
**bounded software preview**, not a completed dual-target physical course.
No connected Pico 2 execution, real electrical behavior, physical transfer,
measured timing or actual handset workflow is verified. This reconciliation
does not add new lesson scope. It requires independent review and deployment
of its own coverage/ledger changes before software-only closure.

The prior [#60 reconciliation](roadmap-acceptance-audit.md) and
[historical release qualification](release-qualification.md) are retained as
snapshots. Original scope in [#1](https://github.com/snowch/pico-embedded-lab/issues/1)
and [roadmap](roadmap.md) remains authoritative; this ledger distinguishes
scoped software evidence, intentionally deferred objectives and physical gates.

## Exact-release evidence (not physical)

- **82 profiles:** 73 RV32 canonical labs, five Thumb comparisons, four
  standalone RV32 assembly experiments; 78 canonical + four standalone.
  49 shared, four concurrency, five analogue, ten serial, 12 local replay,
  two scope profiles; 22 nonempty wiring tables. Every profile has a genuine
  separately SDK-linked physical candidate. No model-entry ELF is flashable.
- [Browser artifact 15830898754](https://github.com/snowch/pico-embedded-lab/actions/runs/47316004576/artifacts/15830898754)
  contains **129 passed / 27 deliberate project-matrix skips**, zero failures
  or flaky tests. [82 origin-denied starter/edit pairs](evidence/main-5346980/offline-starter-challenge-matrix.json)
  execute actual local WASM and machine code; 78 canonical Check challenge
  passes and four standalone actual edit observations; 164 candidate UF2
  builds with correct family and pairwise distinct starter/edit hashes.
  [328 raw diagnostics](evidence/main-5346980/offline-source-diagnostics.json).
  All 30 exercised independent origin gates (28 learner journeys, complete
  offline matrix and prefix artifact audit) record zero successful origin
  replies after denial, zero required-asset fallback and zero external
  origin requests. The separate deliberate cache-loss/recovery test
  records expected denied compiler requests, not a successful fallback.
- [664 geometry configurations](evidence/main-5346980/course-layout-audit.json):
  all 82 lesson profiles plus home at 320/390/820/1440 CSS px in light/dark,
  visible editor/hardware guidance, actionable hints and no document
  overflow. All four project configurations have each of the seven
  origin-denied learner journeys (82 profiles per project), 22 wired screen
  checks each (88 total), and accessibility checks. The archive contains
  136 layout screenshots and 24 shared UX screenshots. [Representative
  screenshot review](evidence/main-5346980/visual-review.json) identifies
  actual archive paths/digests inspected at narrow/wide widths and both
  themes; prior sister-course comparison and its tested shared assets remain
  in [#29 history](shared-course-ui.md). This is not proof of actual
  Android/iOS or all assistive technologies/human learning effectiveness.
- [Actual downloads and favicon](evidence/main-5346980/artifact-downloads.json):
  prefixed Pages-style origin, 67 records (16 candidate UF2/ELF/source
  download sets + 16 build records + three model artifact downloads),
  eight icon render records, bounded cache/compile checks, byte hashes.
  Complete offline release **c9af7640d9c63422bb4a1661**, 153 verified runtime
  assets, 15,793,688 bytes. Representative downloads are genuine browser
  files; all 164 paired candidate blobs were hash-checked separately.
- [Native artifact 15831193535](https://github.com/snowch/pico-embedded-lab/actions/runs/47316004576/artifacts/15831193535):
  [179 native GCC RV32 model cases](evidence/main-5346980/course-native-results.json),
  [10 native ARM model cases](evidence/main-5346980/arm-native-results.json),
  [147 RV32 C physical candidate checks](evidence/main-5346980/candidate-results.json)
  (146 individual starter/edit builds and extra FRAM read-only variant),
  [18 ARM/standalone assembly candidate checks](evidence/main-5346980/assembly-candidate-results.json).
  All 164 browser matrix hashes match the corresponding same-ELF native
  picotool comparators, not a claim of byte-identical independent compiler
  outputs or execution on the board. Native inspection includes actual
  physical ELF load images and SDK vector targets, not physical startup.
- [Immutable artifact provenance](evidence/main-5346980/provenance.json):
  both artifact ZIPs SHA-256-verified against GitHub's artifact metadata
  before extracting 71 original JSON attachments/records, individually
  hashed. The [82-profile physical queue](evidence/main-5346980/physical-queue.json)
  independently joins these records with the exact current lesson routes,
  source/edit hashes, safe fixture metadata and native comparisons. Every
  observation slot is null, status NOT TESTED. These are durable release
  files, not generated expected results or fabricated observations.

## Post-#60 delivery and boundaries

Each PR below was independently reviewed, then merged as a preview and
qualified on exact main. The original active source/asset provenance and
historical counts remain available.

| PR / resolved scoped ticket | Delivered software evidence | Explicit nonqualification |
|---|---|---|
| [#67](https://github.com/snowch/pico-embedded-lab/pull/67) / #60 | Real independent origin denial across full learner matrix, prior extraction, phase-aware result/Boolean labels | No retrospective change to earlier context-offline results |
| [#69](https://github.com/snowch/pico-embedded-lab/pull/69) / #63/#68 | Manufacturer pin/source/wiring contract, actual offline file bytes, local favicon, no hidden required components, authoring regression | No electrical wiring observation, actual phone or native tab-strip test |
| [#70](https://github.com/snowch/pico-embedded-lab/pull/70) / #64 | [Integrated environmental station](integrated-station.md) actual ADC, volatile SPI SRAM, fix gating, synthetic local acknowledgement/retry | No durable station storage or real location/network |
| [#71](https://github.com/snowch/pico-embedded-lab/pull/71) / #65 | [SSD1306 display](i2c-display.md) actual I²C GDDRAM and documented exact physical panel circuit | No physical panel response/brightness/timing |
| [#72](https://github.com/snowch/pico-embedded-lab/pull/72) / #65 | [PIO token capture](pio-digital-capture.md), actual SRAM bits and edges, model/serial sample-index trace | No free-running logic analyser, calibrated physical rate or external signal |
| [#73](https://github.com/snowch/pico-embedded-lab/pull/73) / #65 | [FRAM](fram-log.md) two bounded records, actual I²C writes/reads, controller-reset recovery, separate read-only candidate | No general flash journal, power-loss atomicity or measured retention |
| [#74](https://github.com/snowch/pico-embedded-lab/pull/74) / #66 | [GPOUT0 configuration/PWM reset](clock-reset.md), named actual ELF VMA/LMA and UF2 initialization word | No full clock tree, physical timing, ROM, SDK startup execution or flash emulation |
| [#75](https://github.com/snowch/pico-embedded-lab/pull/75) / #66 | [M-mode ECALL/MRET](machine-exception.md), actual CSR/PC snapshots, independent timer gating/return and SDK vector inspection | No arbitrary fault recovery, broad privilege, external IRQ or Thumb exception controller, physical latency |

## Milestone-by-milestone reconciliation

**V** = verified scoped software; **D** = intentionally deferred broader
behavior (not a pass); **P** = physical observation still pending.
Closure recommendations apply only to the stated bounded software ticket and
are subject to independent acceptance of this PR. They do not close #16.

| Issue | Evidence against original criteria | Recommended disposition |
|---|---|---|
| [#1 epic](https://github.com/snowch/pico-embedded-lab/issues/1) | **V:** first foundation before bulk authoring, real browser compilation/CPU/peripherals, 17 modules, 78 canonical + four standalone, exact offline candidates, software quality, reviewed scope decisions. **D:** full-chip clock/BOOTROM/flash/IRQ/security, measured performance, live GNSS/cellular, calibrated instruments, additional extensions. **P:** actual dual-target execution, device/transfer/electrical evidence. | **OPEN** parent until final physical gate; no whole-chip or complete physical claim. |
| [#2 M1](https://github.com/snowch/pico-embedded-lab/issues/2) | **V:** pinned GNU WASM, genuine edited RV32I/LED, 40 upstream RV32UI per adapter, loader/strict faults, responsive/browser/diagnostics, Pages; #67/69 improve offline. | Already **CLOSED** reviewed software foundation only. |
| [#3 M2](https://github.com/snowch/pico-embedded-lab/issues/3) | **V:** reused Hazard3 CPU, SRAM ELF loader, reset/mux/pads/SIO/raw timer, supported MMIO and SDK tests; #74 scoped clock configuration, #75 selected traps. **D:** whole-chip clock/reset/boot unsupported. | Already **CLOSED** reviewed reference slice only. |
| [#4 M3](https://github.com/snowch/pico-embedded-lab/issues/4) | **V:** pinned SDK runtime/linker/UF2, separate model/physical paths, actual file/download/hash/native checks for all candidates, controlled viewport. **P:** actual LED/serial/USB and real phone transfer. | **OPEN** physical-only gate (#24). |
| [#5 M4](https://github.com/snowch/pico-embedded-lab/issues/5) | **V:** real pinned RV32 TinyCC WASM, real C/assembly objects/disassembly/diagnostics and ABI, 179 native GCC cases, selected M/A/C vectors, actual machine timer and ECALL/MRET and explicit startup/link-image lessons. **D:** broader privilege/full startup execution deferred by #66. | **Recommend bounded software closure** after independent review; physical and broader architecture not implied. |
| [#6 M5](https://github.com/snowch/pico-embedded-lab/issues/6) | **V:** actual ADC/PWM/UART/I²C/SPI/controller reset, named component SDK comparisons and data/error edits, OLED and FRAM; visible safe source/pin/wiring contracts. **P:** separate physical peripheral and storage verification. | **OPEN** for #24; no physical retention/voltage/timing claim. |
| [#7 M6](https://github.com/snowch/pico-embedded-lab/issues/7) | **V:** real DMA SRAM/ADC subset, genuine SDK PIO assembler + selected SM, digital capture, deterministic two harts and shared publication, logical scheduler and DSP integer kernels, timer/ECALL cases. **D:** broad PIO/DMA/RTOS/IRQ/audio and full-chip timing. **P:** measured timing/real multicore/capture. | **OPEN** for physical observations within agreed scope. |
| [#8 M7](https://github.com/snowch/pico-embedded-lab/issues/8) | **V:** pinned Cortex-M33 core, genuine ARM GNU WASM and ELF/disassembly, five focused comparisons, ten native cases and matched separate ARM Secure candidate. **D:** full Thumb ISA, NVIC/TrustZone and wider exception controller not qualified; unsupported system encodings fault. **P:** actual ARM Secure board entry/result. | **OPEN** physical and original broader boundaries. |
| [#9 M8](https://github.com/snowch/pico-embedded-lab/issues/9) | **V:** actual synthetic UART parser/framing/checksum/fix/timeout/retry, local practice rejection/token (not cryptography), full environmental sample/store/fix/local submission, scope projects, PWM synthesis and integer inference. **D:** real modem/GNSS/region/power and authenticated encrypted service, timed audio, sensor/ML generalization. **P:** actual wired station/scope/inference/replay CPU behavior. | **OPEN** for bounded physical paths; no live-network or additional unscoped expansion. |
| [#10 M9](https://github.com/snowch/pico-embedded-lab/issues/10) | **V:** fingerprinted local assets, verified offline manifest, worker cancellation/repair, draft/project persistence, 129 browser passes, 664 layouts, 82 pairs, 88 wired checks, actual downloads, independent review and exact deployment. **P:** actual phone/board transfer, timing/performance and human accessibility; hardware records not yet observed. | Final **software reconciliation** this PR; **OPEN** for actual hardware/device acceptance (#24). |

## Cross-cutting gates

| Issue | Scoped software evidence / remaining gate | Disposition |
|---|---|---|
| [#16](https://github.com/snowch/pico-embedded-lab/issues/16) | **V:** explicit verified release install, cold offline local WASM edit/build/step/run, distinct physical candidates all 82, independently denied origin, lifecycle/repair; **P:** actual connected desktop/phone offline transfer and board result per profile. Learner-owned progress is not qualification. | **OPEN**, mandatory dual target. |
| [#17](https://github.com/snowch/pico-embedded-lab/issues/17) | **V:** canonical hardware metadata, all 22 wired diagrams/tables × four projects, independent manufacturer pin/source checks and actual offline routes; no-extra list for remaining 60. **P:** actual circuit and board evidence. | **OPEN**, keep hardware evidence status separate. |
| [#24](https://github.com/snowch/pico-embedded-lab/issues/24) | **V:** all missing RV32/Thumb/standalone physical counterparts now exist, claims limited to genuine code and same-ELF native candidate comparisons; **P:** actual attached execution every profile or independently justified equivalence. | **OPEN**, final task: [grouped physical validation plan](physical-validation-plan.md). |
| [#27](https://github.com/snowch/pico-embedded-lab/issues/27) | **V:** independently approved coherent preview merges, exact main software CI and separate evidence. **P:** physical verification at end, not retroactive preview rejection. | Retain owner sequencing until final gate. |
| [#28](https://github.com/snowch/pico-embedded-lab/issues/28) | **V:** spatial prerequisite + real time-series polling and ADC FIFO/DMA, actual bounded buffers, trigger/no-crossing and scale interaction, exact safe same-board circuit/candidate, separate user-supplied serial importer. **D:** stretch pre/post/frequency and calibrated instrument not claimed. **P:** safe actual low-voltage physical capture and local transport, no simulation substitute. | **OPEN** actual physical scope. |
| [#29](https://github.com/snowch/pico-embedded-lab/issues/29) | **V:** shared sister-course style/provenance and prior comparison, actual CodeMirror/controls, 82 authored lesson-specific guides/designs, stable route/navigation/drafts, actual informative observations and challenge, visible hardware requirements, current 664 geometry and four viewport/theme journeys, representative visual review; tests enforce authoring. **P:** actual handset usability/assistive technologies and physical execution not inferred. | **Recommend bounded software closure** after independent review; gates #16/#17 remain open. |

#60, #63, #64, #65, #66 and #68 are the reviewed bounded software decisions
and implementation tasks, not claims that unimplemented broader objectives
have been qualified. No arbitrary new curriculum expansion is proposed.
Remaining original objectives explicitly deferred by the bounded design
include full RP2350 ROM/XIP, broad clock and IRQ/exception controllers,
full Thumb architecture, electrical/physical timing and calibration,
durable general flash logging/power-loss guarantees, free-running logic
analysis/addressable LED/SPI display extensions, RTOS/timed audio,
live GNSS/modem hardware and actual secure network services. If later
reprioritized, create precise supported-learning-objective tickets with
independent review and appropriate evidence, rather than treating this
software close-out as their acceptance.

**Next (after independent review/merge and exact-main deployment):**
confirm the scoped #5/#29 decisions, then execute #24's physical plan.
Do not create or report a physical pass without actual observations.
