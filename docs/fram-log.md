# Persistent record recovery: bounded external I²C FRAM

**Preview. No connected Pico 2 or external FRAM has been observed.** The emulator
runs the actual edited C through the browser-local compiler, linker and
RV32 program-entry model. The physical candidate separately links Pico SDK
startup and real I²C0 transfers. Neither proves physical retention.

## Exact candidate fixture

Use a dedicated Adafruit [product 1895](https://www.adafruit.com/product/1895)
Rev B MB85RC256V 32 KiB breakout with installed headers, short wires and the non-W
Pico 2. Disconnect USB before wiring. GP4/header 6 → SDA, GP5/header 7 → SCL,
3V3(OUT)/36 → VCC, GND/8 → GND, A0/A1/A2/WP. Use the breakout’s 10 kΩ pull-ups (R1/R2 in Rev B schematic) to
3.3 V; no 5 V or extra devices. See
[breakout pinouts](https://learn.adafruit.com/adafruit-i2c-fram-breakout/pinouts)
and [datasheet and schematic](https://learn.adafruit.com/adafruit-i2c-fram-breakout/downloads).
The MB85RC256V datasheet DS501-00017-3v0-E pp. 2, 8–11 specifies
2.7–5.5 V, write protection, two address bytes, sequential writes/read and
repeated-START random read; the firmware uses a 100 kHz SDK bus with bounded
per-character timeouts. Do not use FRAM holding needed data. Only addresses
0–9 are intentionally overwritten; Pico flash is not used for this log.

## Model and record contract

A fresh isolated fixture has 32,768 bytes initialized to 0xff by convention
(not a claim about factory FRAM contents). An explicit test image may supply
existing bytes. Actual DATA_CMD operations address memory at slave 0x50; the
model implements two-byte address, sequential bytes and repeated START, STOP,
address wrap, not electrical behavior, WP-high, device ID or current-address
read. Controller disable/reset drops transient framing and receive FIFO,
but does not erase external bytes. A new run creates a fresh fixture; no
browser persistence, general reboot, physical power-fail or atomicity claim.

| Offset | Value |
|---|---|
| 0 | format version (1) |
| 1 | sequence (slot 0: 1, slot 1: 2) |
| 2 | sample |
| 3 | additive checksum, low 8 bits of preceding 3 bytes |
| 4 | 0xa5 committed, otherwise invalid |

The starter explicitly invalidates each slot's marker, writes payload, then
writes commit marker last. It resets only I²C0 and reads both records from
external memory into SRAM. Select valid sequence 2, otherwise valid sequence
1, otherwise no record (65534); transfer errors return 65535. The starter
returns 99 from the newer record; omitting its commit returns 42 from the
older record. These fixed two slots and additive checksum teach bounded
validation, not a production journal, sequence wrap, authenticated data,
arbitrary interruption handling, or guaranteed crash consistency.

With actual hardware later, record serial result after starter/edited build.
To check retention separately, set mode=0 in the same source, build and
transfer that read-only candidate, disconnect/reconnect the same FRAM and
Pico 2, then observe actual USB serial result. Blank/invalid records must
not be presented as successful storage; inspect transfer errors separately.
Do not record these **expected** results as observed physical evidence.
