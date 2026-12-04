# DMA, PIO, dual-core and oscilloscope learner audit (#52 / #29 / #28)

Exact deployed base `94fb49f2299b5850ec8a31f4e6c6fd6ee1e90393` ([main CI / Pages](https://github.com/snowch/pico-embedded-lab/actions/runs/47096669107)). The [12 original code maps, predictions and starter/edit hashes](evidence/dma-pio-scope-clarity-m52.json) extend the prior shared starter guide; provenance labels distinguish the actual C, assembly companion and PIO editors. No executable sources, challenge edits, model, firmware pipeline, hardware profiles or physical instructions changed.

| Lesson | First-use explanation | Actual execution evidence |
|---|---|---|
| DMA copy | Source/destination SRAM addresses, word count, increments, BUSY | Source and destination arrays, transfer/remaining counts, return |
| DMA fill | Fixed read address, advancing write address | Four actual words and endpoint sum |
| DMA capture | Synthetic SRAM input, copy and min/max | Actual captured words and span, not ADC acquisition |
| PIO wave | Program load, wrap directives, output direction and encoded delay | Real PIO assembled words, steps, pin transitions |
| PIO FIFO | TX word, blocking PULL, OSR and OUT | Actual FIFO consumption and modeled LED |
| PIO input | Input shift register, blocking PUSH, RX-level poll/read | Ideal GPIO3 low/high, actual returned word, RX level |
| Dual-core mailbox | Model entry, shared data/flag, wait | Actual SRAM data/flag and nonzero peer instructions |
| Dual-core atomic | Address argument and AMOADD.W read-modify-write | Actual counter, done and peer instructions |
| Dual-core reduce | Nonoverlapping index ranges and partial sum | Actual peer SRAM result and combined return |
| Scope buffer | Four channel values, memory copy and extrema | Transfers and channel span versus maximum |
| Scope polling | COUNT/INTERVAL, ADC READY, TIMER0 timestamps, complete capture | Actual SRAM plot, sample table, span and programmed interval |
| Scope DMA | FIFO/DREQ, fixed read and incrementing write, nominal timestamp, threshold crossing | Actual DMA transfers, capture and trigger/no-trigger plot |

The fresh offline desktop/phone journey navigates the nine advanced labs, then selects the scope sequence. It verifies source origin labels, GPIO3 Low/High, actual FIFO and PIO transition results, both real model harts and shared SRAM symbols, DC versus square ADC capture and the separate trigger/interval edits, and the plotted firmware samples and table. It applies the visible exact hint in the proper source editor, checks the recompiled challenge, builds candidate UF2s, saves screenshots and actual rendered values, checks accessibility and forbids external requests. The 77-pair cold offline and 624-layout regressions remain in CI. Model ticks/nominal DMA timestamps, peer interleaving, volatile flags, pin transitions and fixture data do not establish physical sample rate, voltage, hardware memory ordering, throughput, scope calibration or connected-board execution. Final physical qualification remains #24.


**#65 follow-up:** the historical twelve-lesson audit above remains unchanged; [PIO digital capture](pio-digital-capture.md) adds the thirteenth guide and actual 32-slot digital waveform.
