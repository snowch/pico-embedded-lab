# Foundation beginner clarity (#44 / #29)

Source audit base: `2505d61295621fa17c386e9f5e1353715233eafd` ([exact deployed main test/native/deploy CI](https://github.com/snowch/pico-embedded-lab/actions/runs/47035009842)). The [per-lesson source audit](evidence/beginner-clarity-m44.json) records original source hashes, exact code fragments and their plain-language annotations, the pre-run prediction and the actual named observation fields. The compiled starter/edits, model execution/assessment, hardware requirements, SDK candidate paths and course sequencing are unchanged.

| Foundation | Clarification before running | Actual evidence to inspect |
|---|---|---|
| 0.1 | Assembler directives versus instructions; labels; destination/source/immediate; zero register; four-byte sequential PC; jump hold | Entry a0/PC, first instruction and next PC, final a0 |
| 0.2 | LUI shift by 12, exclusive stack top, downward allocation, RA and call/return; local stack storage is not universal | Entry and current sp, lowest nonzero sp, return address and integer |
| 1.1 | Object vs executable ELF, symbols and relocations, integer calling convention and disassembly | Separate actual objects/ELF, assembly sum SRAM and C return |
| 1.2 | Flash vs SRAM, four section purposes, LA/LW, VMA/LMA, NOBITS and LOAD lengths | Actual section/segment addresses, named words and physical candidate metadata |
| 1.3 | File-backed initialization versus reserved/cleared BSS, model loader versus physical SDK startup; later C update | Entry vs current SRAM words, actual return |
| 1.4 | ELF versus UF2 transfer container, payload and family, candidate versus actual report | Actual model marker and separately built candidate metadata, unverified physical report |
| 2.1 | Local assembly comparison first; volatile C write of bit mask to hardware address; output setup is prepared | SIO latch and modeled LED, then actual edited model and candidate |

The annotation cards are explicitly original-starter excerpts; their code belongs to the visible editor or the read-only startup indicated. They precede the existing learner-owned prediction, not the observed result. No external reading is required. Use local assembly GPIO comparison, return to the C lab and run; sister course links remain optional enrichment.

The persistent seven-lesson Playwright journey begins from a fresh browser draft and verified offline cache, follows the next lesson links through 1.4 and the GPIO comparison link for 2.1, records learner predictions, steps/executes real programs, checks named values, applies the actual visible challenge hint, rebuilds and checks compiled results, captures code/observation screenshots and builds separate candidates. It verifies no external requests and runs Axe checks. Existing 77-pair offline and 624-configuration layout regressions remain required. This is a targeted beginner clarity and software-evidence audit, not a claim of human learning efficacy or physical boot/hardware execution. #29 broader sentence-by-sentence review and final #24 connected-board qualification remain open.
