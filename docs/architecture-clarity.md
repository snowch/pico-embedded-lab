# Architecture comparison and standalone assembly learner audit (#58 / #29 / #8 / #10)

Exact deployed base `76a56f07cdeaa670600ff322dafb188ecb573c78` ([main CI / Pages](https://github.com/snowch/pico-embedded-lab/actions/runs/47150363721)). The [12 original code maps, predictions and starter/edit hashes](evidence/architecture-clarity-m58.json) complete original-starter annotation coverage across the course: 68 RV32 canonical, 5 Thumb canonical, and 4 standalone RV32 screens. Reuse the shared annotation renderer and styling, with accurate source/companion/Thumb/standalone labels. Existing course prediction content, physical requirements, challenge/manual paths and executable sources remain unchanged; correct the ARM call lesson's descriptive outcome to match its actual POP into PC, not BX LR.

| Screen | First-use explanation | Actual model observations |
|---|---|---|
| RV32 ABI | C declaration, a0/a1, SUB, RET | Returned difference |
| RV32 loop | Count, accumulation, decrement and branch | Sum and executed instruction count (includes hold loop) |
| RV32 memory | Volatile named word, load/add/store | Actual SRAM word and return |
| ARM add | Directives, MOVS/ADDS and NZCV | r0 and flags |
| ARM loop | SUBS and BNE on Z | r0, final r1 and flags |
| ARM call | BL/LR and saved stack, POP into PC | Actual SP before/during/after PUSH/POP, LR, r0 |
| ARM GPIO | Literal addresses, mask, STR and OE/OUT aliases | Mux/pad, latch, LED |
| ARM memory | Linked aligned word, LDR/STR/reload | Named actual SRAM and r0 |
| Standalone baseline | Pseudo-instruction, preconfigured GPIO, SW and hold | Actual latch, OE and LED |
| Standalone LED | Reset/mux/pad and ISO bit | Unchanged latch/OE, altered pad/drive/LED |
| Standalone input | GPIO_IN mask and conditional branch | Low/high and inverted branch, actual latch/LED |
| Standalone timer | Timer raw-low, unsigned elapsed compare and XOR | Actual transition count and interval at equal instruction budgets |

The fresh verified-cache offline desktop and phone journey follows the three RV32-to-Thumb comparison links in both directions, observes actual return/flag/register/word data and steps the Thumb call to check stack save and restore. It uses actual hint-focused keyboard edits with full source equality and the genuine challenge checker; the four standalone screens are explicitly manual and have no fabricated checker. It tests low/high GPIO, pad isolation and actual timer interval changes, builds candidates, saves observed values and screenshots, checks accessibility and forbids external requests. The persistent responsive matrix now requires an original-code guide before each of all 77 editors at all four viewports and both themes. A unit invariant checks exact one-guide-per-screen coverage. This is software/educational evidence, not proof of physical execution, timing, pin voltage, full CPU architecture, or learning effectiveness. Final connected-board qualification remains #24.
