# M5: functional peripheral subsets and modules 4–7

Refs #6 / epic #1. All lessons compile real C to RISC-V ELF and execute it.
The virtual bus dispatches actual CPU MMIO reads/writes into the following
bounded models; the UI displays observed device state. SDK 2.3.1 headers
are an independent register-address/reset-value reference, not a hardware
test. Every starter and a meaningful edit are independently compiled by
TinyCC WASM and native Pico GCC and executed in the model.

| Block | Implemented tested subset | Explicit limitations |
|---|---|---|
| ADC 0x400a0000 | CS, RESULT, enable, input selection 0–4, temperature enable, START_ONCE/READY, 12-bit fixture, four modeled instruction ticks | No physical voltage/pad analogue behavior, ADC FIFO/continuous/DREQ, calibration, noise or real conversion timing |
| PWM 0x400a8000 | 12 slice CSR/DIV/CTR/CC/TOP registers, edge-aligned free-running, divider at least 1, GPIO0–31 function 4, GPIO25 B slice4; modeled samples and programmed duty | No phase-correct/inversion/divmode/IRQ, clock tree, real time, buffering on wrap or electrical servo/power claims |
| UART0 0x40070000 | DR/FR, IBRD/FBRD/LCR_H/CR, GPIO0 TX/1 RX mux + pad, ideal 8-bit configured serial, bounded TX trace and finite RX fixture; RXFE | No baud/bit timing, real UART FIFO scheduling, framing/parity/error flags or external serial device |
| I²C0 0x40090000 | CON/TAR/ENABLE/DATA_CMD/STATUS, TX/RXFLR, RAW_INTR_STAT, TX_ABRT_SOURCE and clear STOP/ABRT; GPIO4/5 mux + pad, read-only sensor 0x48, register pointer/read/STOP, absent target abort | Ideal transaction model, no bus waveform/electrical ACK, real pacing/arbitration/speed/interrupts or other devices |
| SPI0 0x40080000 | CR0/CR1/CPSR, DR/SR; GPIO4 RX/6 SCLK/7 TX, GPIO5 SIO active-low CS, 8-bit mode0, bounded RX, actual READ/WRITE command bytes to 256-byte volatile memory fixture | No physical flash erase/page program/persistence, electrical timing, other SPI modes/devices |
| RESETS / mux | matching supported device reset bits; strict held-in-reset faults; selected pin functions and masks | Unknown bits/addresses/widths still fault; no complete reset tree/clock tree |

Synthetic ADC values can be changed with a slider. PWM samples are drawn
from the actual modeled counter; no invented timing. UART bytes, sensor
transactions and SPI readbacks are driven by firmware, not source matching.
Module 7 includes a volatile SPI record round trip, SRAM ring buffer, checksum
and error handling. A board test must be recorded separately using the M3
protocol before any physical claim. The virtual sensor is intentionally not
represented as a specific commercially available device.

There are 25 canonical C/assembly labs after this batch (10 previous, 15 new).
Additional clock/interrupt/DMA/PIO/multicore and storage semantics remain
separate milestones. No full RP2350 conformance or physical timing claim.


**#65 display follow-up:** see [SSD1306 logical GDDRAM and exact candidate wiring](i2c-display.md). I²C0 now additionally routes actual write streams to an explicitly present 0x3D OLED fixture (not the sensor path). This is the bounded horizontal-addressing/framebuffer subset, not full SSD1306 or electrical timing. The historical table above records the original M5 scope.

**#65 storage follow-up:** see [bounded MB85RC256V FRAM recovery](fram-log.md).
I²C0 at 0x50 implements two-byte memory pointers, sequential reads/writes,
repeated START and retention across controller-only reset. Fresh fixture
creation is isolated; physical retention and arbitrary interruption remain
unverified. The SPI fixture remains volatile.
