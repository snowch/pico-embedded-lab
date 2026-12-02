# Physical serial and station candidates (#24)

These are **candidate builds, not measured hardware outcomes**. The canonical
virtual programs still use the qualified modeled UART/I²C/SPI subsets. On the
physical path the original learner body and its challenge edit are compiled
in the browser, while the named starter transport helpers are replaced with
real Pico SDK transfers. The full generated C is downloadable for inspection.
The original transport helper must remain intact for this adapter; the SPI
adapter expands the canonical READ/WRITE command framing to two address bytes.
These are target-specific adaptations, not claims that the model reproduces
electrical signaling or all peripheral registers.

| Labs | Device and expected physical test |
| --- | --- |
| UART terminal, station sensor | UART0 TX GP0 (header 1) through 1 kΩ to RX GP1 (header 2). USB stdio is separate; UART RX is actually captured, with bounded polling/error reporting. Expect Pico / Lab, or H / L derived from actual ADC. |
| I²C sensor and NACK | TMP102, 3.3 V, ADD0 grounded, 4.7 kΩ SDA/SCL pull-ups, GP4/5 (pins 6/7). Read both bytes then display the upper byte, which depends on the actual register. Absent 0x49 must report failure; 0x48 should read. |
| SPI read/log and station storage | Microchip 23K256-I/P SRAM, 3.3 V, GP4 RX, GP5 CS, GP6 SCK, GP7 TX, CS pull-up, HOLD tied high. Actual SPI0 mode 0, nominal 1 MHz. 16-bit addresses, true writes and independent reads; initial seed written on-board for the read lab. SPI has no device acknowledgment; actual received bits alone do not prove device presence, and independent wiring/readback checks are needed. |
| Both station variants | 10 kΩ linear pot between 3V3(OUT) and AGND, wiper via 1 kΩ to GP26 (pin 31). Change knob and reset; ADC result is variable, not the model count. |

See each lesson's hardware panel for full header and component pin assignments,
BOM, diagrams, and setup. Disconnect USB before wiring, use only 3.3 V and
decouple each external part. The SRAM is volatile, not flash. No actual sensor
accuracy, wire timing, sample rate, power or storage durability is claimed.
Primary references: [Pico 2 pinout](https://datasheets.raspberrypi.com/pico/Pico-2-Pinout.pdf),
[TI TMP102 datasheet](https://www.ti.com/lit/ds/symlink/tmp102.pdf),
[Microchip 23K256 DS22100F](https://ww1.microchip.com/downloads/en/DeviceDoc/22100F.pdf).

## Build and qualification

The extended runtime is derived from the pinned native Pico SDK 2.3.1
reference under `tools/rv32-sdk-extended/`, linked with `hardware_i2c`,
`hardware_spi`, `pico_multicore` and `pico_stdlib`, using the same SDK,
TinyUSB and GNU RISC-V toolchain as the original candidate runtime.
`tools/prepare-rv32-extended-runtime.py` derives the relocatable object and
linker script from that reference; `tools/rv32-extended-runtime.sha256`
checks the distributed files. The browser uses local TinyCC and GNU binutils
WASM, real SDK startup, and the existing UF2 formatter. It does not contact
a compilation service. Original candidate profiles retain the original runtime.

The actual connected-board acceptance remains a separate gate: follow
[the evidence protocol](physical-firmware.md) for each starter and edit,
record the board and circuit, device measurements and serial transcript,
and independently confirm failure states and changed results. Do not flash
the virtual model ELF. No connected-board tests have been performed.
