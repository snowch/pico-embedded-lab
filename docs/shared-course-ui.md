# Pico course UI: shared migration preview (#29)

This document records earlier migration snapshots and counts. See the [current final software acceptance evidence](final-software-acceptance.md) for the 82-profile deployed course, current geometry/learner reviews and closure recommendation; real device and physical board evidence remains unverified.

Authoritative design: [canonical shared course design guide](https://github.com/snowch/cuda-python-lab/blob/main/docs/course-design-guide.md)
and [RISC-V Assembly Lab course style](https://github.com/snowch/riscv-assembly-lab/blob/main/docs/course-style.md).
The first migration batch follows the owner's priority update: shared home,
navigation, header, theme, local fonts/icons and actual CodeMirror workbench
across RV32, ARM and assembly experiments, including the oscilloscope.
The separate physical builder and qualification matrix receive the same header.
Do not copy RV64/xv6 execution or confuse it with RP2350.

- Bare root is the course overview. All previous direct root `?profile=...`
  links redirect to `assembly/?profile=...`. Course and ARM direct links
  retain their existing IDs and draft keys.
- Every page loads the bundled local IBM Plex fonts, a native theme preference
  and the sister course's header control/icon implementation. The real offline
  service-worker verification drives the saved badge. Opening dialogs does
  not run code or download. The existing explicit download/update action,
  release hashes and failure behavior remain intact.
- Label, editor content and underlying textarea value are one source contract.
  The visible CodeMirror document uses local C/C++ or assembly highlighting,
  not a compiler substitute. Source modification triggers the existing build
  invalidation/draft pipeline. Programmatic restores and project imports
  synchronize the editor. The physical and virtual worker/toolchain calls
  remain unchanged.
- The inline outline, breadcrumbs, prediction and reversible completion
  are independent of execution and physical qualification. Progress counts
  all 69 canonical labs and four assembly experiments; completion is learner
  owned, not a test or board pass. Open/close outline without resetting code.
- All hardware requirements, safe wiring, qualification boundary, actual
  observations, physical build buttons and downloadable artifacts stay visible.
  Focused per-lesson diagrams and observation/reading-order refinement are the
  next coherent batch, not claimed complete by this shared shell change.

## Provenance and tests

Exact shared assets come from sister RISC-V commit
`4a3161f8298bdfd2c11708f66b206f404c7e2923`; copied notices and
`tools/shared-ui.sha256` pin the bundle, fonts, and header. See site NOTICE.
The authoring contract for new lessons is the existing metadata, hardware
requirements, valid challenge and stable IDs. New entries appear in both
outlines; maintain a complete editable program and honest result labels.
The shared browser regression validates home and links, actual edits/build,
open outline preserving state, progress/prediction/draft retention, theme and
dialogs, and screenshots at 320/390/820/1440 in both schemes. Broader
lesson-specific visual audit and actual board acceptance remain on main.

## Reference lesson educational batch

Modules 1–3 (source-to-silicon, digital I/O, time/events) and the scope
prerequisite + two scope labs now have authored specific questions, prepared
setup, concept-path diagrams and interpretation after the observed result.
The original exact challenge is presented after the initial observation.
For these 16 lessons, unrelated peripheral panels and irrelevant LED
state are suppressed; focused cards read actual worker snapshots (including
named ELF SRAM words for memory and ISR examples, pin mux/isolation and
trace-derived timing). An unavailable edited symbol is left unavailable,
not inferred from expected results. The scope trace is still the actual
captured buffer. Register and MMIO inspection remain discoverable, with
relevant trace examples open initially. The other lessons retain their
existing learning content until migrated in coherent, reviewed batches.

## Peripheral educational batch

Modules 4–10 add 24 individually authored lesson designs: ADC, scaling and
thresholds, PWM period/duty and clamping, actual UART/I²C/SPI transport,
ring buffer/checksum, DMA arrays, PIO state machine and multicore shared
state. Reference coverage is now 40 RV32 lessons. Modeled waveform panels
are visible only for relevant PWM/PIO output; no unrelated LED, modem or
generic fixture JSON is shown in these reference designs. Actual snapshot
metrics include ADC code, programmed PWM counts, FIFO levels, transport
transactions, DMA destination data and bounded real named ELF SRAM arrays.
The inputs are prepared before the editable experiment, with exact challenge
after observing the initial result. Hardware setup and evidence boundaries
remain unchanged.

## Complete concept-specific preview coverage

The final educational batch covers the remaining 24 RV32 system,
performance, GNSS, practice modem, capstone and TinyML lessons plus all
five Thumb comparisons and four original RV32 assembly experiments.
All 69 canonical and four baseline lessons now have authored questions,
prepared setup, distinct concept paths and relevant execution observations.
The GNSS/modem output remains a synthetic local parser/protocol fixture;
signed TinyML/signal arrays are actual bounded ELF SRAM words, not trained
model predictions. The Thumb memory comparison reads the actual aligned
SRAM word at the ELF label, and non-GPIO Thumb exercises no longer show
an unrelated LED. Corrected the environmental station outcome to raw
ADC-count threshold, matching the actual code (not an mV calculation).
This is a preview implementation of the educational migration, not a
claim of final release qualification or physical board evidence.

### Typed scalar and paused-state presentation (#37)

Result metadata explicitly declares unsigned 32-bit or signed two's-complement
interpretation; all raw return bits remain available in the hexadecimal
register view, and assessment comparisons continue to use unsigned exact
bits. Signed instructional quantities (temperature tenths, signed arithmetic
and integer accumulator) can show negative decimal values without changing
the executed program. Build-entry/step/bounded-run/hold/fault states are
labeled as paused or faulted, with in-flight requests distinguished from
the last available snapshot. No hardware qualification change.

### Module 0 foundations (#42)

The course now starts at Boot and startup (module zero), with the seven practical topics described in [the foundational plan](boot-and-startup.md). Existing IDs and progress keys stay stable. A shared editor can switch between actual assembly and C syntax/accessible labels without changing a saved draft; the related assembly and Thumb comparisons are linked from the foundation sequence. The full layout and offline matrices expand to 77 experiments plus home (624 width/theme configurations). Actual build metadata and model entry observations accompany explanatory boot/section diagrams; no physical boot trace is simulated.

### Beginner clarity follow-up (#44)

The first seven foundations now pair exact original-starter excerpts with concise operand, label, stack, linker, section, UF2 and GPIO explanations before the learner's prediction. The [source audit](beginner-clarity.md) and fresh offline seven-journey test provide a pattern for the remaining sentence-by-sentence educational review under #29; no build or physical qualification change.

### GPIO and time/event follow-up (#48)

The seven [Module 2/3 introductory annotations](gpio-event-clarity.md) reuse the foundation guide for exact code excerpts and meaningful predictions. Explicit GPIO/latch/mask/ideal-input distinctions and timer/ISR execution observations support the broader #29 educational review. No hardware claim or change to compiled sources.

The [hardware/authoring qualification contract](hardware-authoring-qualification.md)
adds independently reviewed wiring references, exhaustive 77-profile metadata
and 18 wired-screen checks, real browser download bytes, prefixed offline
favicon and reproducible software budgets. Physical observations remain pending.

## Permanent global tool status contract (#77)

Use the existing Offline saved-tick overlay as the compact visual reference.
Keep the single-line tool name and one existing actionable control; do not
introduce a new global tool or status row. Use a 15px circular badge at
right −5px / bottom −3px on the 24px icon, with 2px surface separation and
an 11px glyph. The existing Offline saved tick and update dot retain their
verified-service-worker semantics and appearances; unchecked, checking and
failed caching use the same neutral, activity and unavailable glyphs. For the runner use green
tick (#176b5b) for checked availability, blue activity (#175cd3) while actually
busy, grey dash (#52616b) before checking, and red exclamation (#b42318)
for genuine runner/load failure. Glyphs are white; reduced motion retains
a static blue activity glyph. Do not use colour alone.

The compiler/model are created on demand; never infer a loaded worker from
a fresh page. Cancellation preserves the last known availability; an ordinary
learner compilation error does not mark the runner unavailable. Bounded
execution and paused/stepping results remain in the workbench. Physical
candidate build success is not physical board execution evidence. The
runner dialog exposes availability and local operation detail, with an
accessible full button name and existing keyboard/touch action. The badge
is decorative, non-focusable and cannot consume a second layout row. Local
status and diagnostics remain explicit. A route without an existing runner
does not acquire one. Regression coverage must exercise actual worker
operations, failed module retrieval/recovery and offline verification, and
check 320/360/390px, tablet and desktop in both themes.

## Compact code runner settings

The runner control retains the existing terminal badge for actual local
availability. Its settings now use the CUDA Python guide's header-anchored,
non-modal popover: title and Close on the same row, consistent themed surfaces,
viewport-constrained width and keyboard Escape/focus restoration. The panel
reports the same local build status and distinguishes virtual execution from
physical-target artifacts. It does not introduce warm-worker settings or
memory/run timing readouts that this course's on-demand tools do not measure.
The lesson's own build and run controls remain the only way to start code.

The browser header regression checks panel bounds, initial focus, expanded
state, Escape and unchanged build status on every runner route in both themes.


When a learner scrolls the page while the Code runner panel is open, closing
with Escape or Close restores focus to its trigger and reveals it if it has
left the visible viewport. Outside dismissal does not move the page.
