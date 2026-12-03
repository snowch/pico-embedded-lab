# Runtime, signal-processing and integer-inference learner audit (#54 / #29 / #10)

Exact deployed base `47622bf23d1b5ddb2534b67082e9e2d427fea013` ([main CI / Pages](https://github.com/snowch/pico-embedded-lab/actions/runs/47106494220)). The [ten original code maps, predictions and starter/edit hashes](evidence/runtime-inference-clarity-m54.json) extend the shared starter guide. They preserve executable source, challenge edits, model, firmware pipeline and physical profiles.

| Lesson | First-use explanation | Actual execution evidence |
|---|---|---|
| Cooperative ticks | Remainder, inclusive loop, independent counting and decimal encoding | Returned fast/slow dispatch count |
| Deadline budget | Synthetic duration words and strict deadline compare | Actual SRAM words, missed count |
| Runtime state | Three logical state transitions, exclusive bound | Completed record cycles |
| Fixed-point filter | Bounded four-value mean, integer truncation | Actual changed SRAM words and mean |
| Mixed kernel | MAC operands, ABI a0/a1/a2, MUL/ADD/RET, equality | Actual Boolean result and flag |
| Audio table | Signed integer values, positive vs nonnegative | Actual signed SRAM and qualifying count |
| Synth PWM | Amplitude words, successive unpaced compare writes, TOP+1 | Actual table, final B compare and programmed duty |
| ML features | Signed absolute magnitude and integer mean | Actual signed SRAM and returned feature |
| ML quantized | Signed weight products, bias and accumulator | Actual input/weight words and signed score |
| ML classifier | Same score expression, threshold vs class output | Actual input/weight words and Boolean flag |

The fresh offline desktop/phone journey navigates the ten labs (course jumps for nonconsecutive lessons), checks original code labels and every named field, exercises an additional actually negative accumulator with signed weights before restoring the original and applying the exact challenge, rechecks compiled evidence and builds candidate UF2s. It captures actual values and screenshots, checks accessibility, and verifies no external requests. The 77-pair cold offline and 624-layout regressions remain required. Logical scheduler opportunities are not measured hardware timings; the mean, PWM writes and feature arrays are not calibrated audio; these small hand-authored integer calculations do not demonstrate trained-model accuracy, real-world inference performance, or physical Pico 2 execution. Physical qualification remains #24.
