# Analogue, wired-interface and storage learner audit (#50 / #29)

Exact deployed base: `ff71e7f2e040155c3ae4448a46e6b4730a9469fe` ([main CI/Pages](https://github.com/snowch/pico-embedded-lab/actions/runs/47087013641)). The [15 original source annotations, predictions and source/edit hashes](evidence/analogue-interface-clarity-m50.json) extend the shared starter-guide pattern from #44 and #48, without changing executable sources, challenges, model, physical profiles or hardware requirements.

| Lesson | First-use code explanation | Actual named observations |
|---|---|---|
| ADC one-shot | Channel field, START_ONCE, READY, 12-bit mask | Conversion and return from chosen input or channel 1 |
| ADC scale | Multiply before integer division, assumed millivolt reference | Same conversion code, changed arithmetic estimate |
| Photo threshold | READY, inclusive comparison, latch write | Raw conversion and return, LED state |
| Temperature | Internal channel, signed fixed-point difference | Channel 4 conversion and illustrative tenths |
| PWM dimmer | TOP+1, 16-bit compare B packing, high count ratio | Programmed period, compare B, duty and returned percent |
| PWM period | Inclusive TOP with unaltered compare | Period, compare and changed duty |
| Servo counts | Closed-interval clamp, normalized counts | Return, compare and modeled duty |
| UART terminal | FIFO full flag, byte store, C pointer and terminator | Actual TX stream and count |
| UART parser | Empty FIFO sentinel, ASCII digit conversion | Remaining bytes, sum versus count |
| I2C sensor | Target address versus register pointer, read command | Configured target, completed transactions, returned byte |
| I2C NACK | Absent target, abort bit, out-of-byte-range sentinel | Target, actual abort, returned value |
| SPI read | Active-low CS, read opcode, address, dummy transfer | Transaction count, returned byte |
| SPI log | Distinct write/read transactions and retrieved value | Transaction count, actual readback |
| Ring buffer | Four SRAM slots, masked increment, overwrite | Actual SRAM words and encoded return |
| Logger checksum | Data bytes vs stored sum, modulo-256 comparison | Actual Boolean comparison and return |

The fresh offline desktop/phone journey opens a verified cache, disconnects, reads the original code annotations before prediction, exercises the three ADC0 controls with alternate inputs and restores the challenge defaults, examines every named execution field, applies each visible exact hint and checks the genuinely recompiled challenge. It builds a candidate UF2, saves annotation and observation screenshots, checks accessibility and forbids external requests. The existing full 77-pair cold offline and 624-configuration layout regressions also remain required. No physical electrical, analogue, timing, wiring, transport, storage durability or connected-board claim follows from these software observations; qualification remains final under #24.
