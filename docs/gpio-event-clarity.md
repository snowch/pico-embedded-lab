# GPIO and time/event beginner audit (#48 / #29)

Exact combined base `2e1a973b9d398e40f4b99977f86edd113f9ccb81`: [deployed CI and native comparison](https://github.com/snowch/pico-embedded-lab/actions/runs/47066459736). The seven [audited source maps and predictions](evidence/gpio-event-clarity-m48.json) extend the #44 annotation pattern without altering any compiled starter, challenge, model behavior, hardware metadata or candidate build.

| Lesson | Code-paired first-use explanation | Actual evidence |
|---|---|---|
| Pad isolation | Separate pad-control bit 8 (0x100) from OUT and OE; 0x56 ↔ 0x156 | Isolation, unchanged latch/OE and changed modeled LED |
| Button | Input address, GPIO3 mask 8, Boolean branch, input vs LED return | Low/high model input and result; high with inverted branch |
| Counter | Exclusive loop bound, binary 1111, CLR then SET, readback | Actual low-four bits and decimal return, no onboard LED |
| Traffic state | Table selects one bit, old-three-bit mask 7, exclusive bound | Actual low-three bits and decoded functional state, no timing |
| Timer | Release, raw-low reads, unsigned elapsed subtraction, constant 64 vs trace-derived interval | Actual trace interval in model ticks, return constant and LED |
| Debounce | Local samples, candidate reset, saturating count, accepted transition | Actual count after algorithm execution, not contact timing |
| Machine timer IRQ | Compare, enable, trap vector, handler counter, preserve temporary state, MRET | Actual trap and SRAM counts, cause, and changed return without another trap |

Annotations are read-only original-starter excerpts, with actual code origins, before the prediction and editable source. The persistent desktop/phone journey starts from fresh drafts after verified local cache preparation, navigates through the seven labs, tests both virtual GPIO3 levels, checks actual named fields and timer/trap evidence, edits the exact displayed hint, rebuilds/checks and generates a separate candidate UF2. It captures screenshots and verifies no external requests and accessibility checks. The existing 77-pair offline and 624-layout regression remains required; the layout check now also verifies annotation code-block overflow. No simulated output is evidence of physical GPIO voltage, external LED/circuit operation, timer duration, IRQ latency or connected-board execution. Physical board qualification remains final (#24).
