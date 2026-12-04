# #65 focused display batch — SSD1306 logical GDDRAM

**Software preview, NOT TESTED on a connected Pico 2.** A new Module 6 lab,
`i2c-display`, fulfils the promised display outcome without an artificial
lesson-count target. Physical circuit and profile must be independently
reviewed in the PR before publication; no electrical qualification claim.

## Exact referenced component and proposed physical candidate

- [Adafruit 326 0.96-inch 128×64 monochrome OLED STEMMA QT](https://www.adafruit.com/product/326)
  (not the older SPI-default board, generic four-pin modules, SH1106,
  or 128×32 variants). Product documentation identifies 3 V/5 V
  microcontroller compatibility, built-in regulator/boost and I²C/SPI
  support.
- [Manufacturer wiring guide](https://learn.adafruit.com/monochrome-oled-breakouts/wiring-128x64-oleds):
  STEMMA QT version has J1/J2 closed by default for I²C, auto-reset
  circuitry, default 128×64 address 0x3D. Do not cut/solder jumpers.
- [Rev A STEMMA QT schematic](https://learn.adafruit.com/monochrome-oled-breakouts/downloads#schematic-and-fabrication-print-for-0-dot-96-oled-stemma-qt-version-3069580):
  observed the schematic image (19 Dec 2019), 10 kΩ pulls to VCC on
  connector SDA/SCL, BSS138 level shifters, AP2112K-3.3 regulator, APX803
  reset, SSD1306 controller. SA0 open/high corresponds to 8-bit write
  address 0x7A = seven-bit 0x3D; SJ3 open. The schematic's older
  SPI-default annotation is superseded by the explicit STEMMA QT wiring
  guide. Use only the documented I²C default revision.
- [Non-wireless Pico 2 pinout](https://datasheets.raspberrypi.com/pico/Pico-2-Pinout.pdf)
  (reviewed #63) and pinned [Pico SDK 2.3.1](https://github.com/raspberrypi/pico-sdk/tree/079c6f39023649b154152db30f1d781e884879bc),
  RP2350 `io_bank0.h` I²C0 function 3 for GP4/5.
- [SSD1306 Rev 1.1, Apr 2008, plus Rev 0.4 charge-pump app note](https://cdn-shop.adafruit.com/datasheets/SSD1306.pdf),
  sections 8.1.5 (I²C write/control/ACK), 9.1 (commands), 10.1.3–5
  (horizontal addressing and ranges), 10.1.19 (VCOMH), app note 2.1
  (0x8D/0x14 charge-pump setting). SHA-256 of downloaded PDF:
  `d55f875357de96d8c0e92153a389acc57e8bab4db7a0687f2e0bd3362f0036f6`.
  Downloaded original schematic image SHA-256
  `fde45f48a4cc569c3ed7dacb36b35b1d76a51e8a48df0a6889e711128955a774`.

Proposed wiring (same GP4/5 mapping as earlier TMP102, a **separate** circuit):
disconnect USB before connecting the short labelled STEMMA QT-to-header
cable. No other I²C devices, no 5 V or external supply. Check pin labels
and polarity rather than assuming cable colour.

| Pico 2 signal | Physical header position | Adafruit 326 STEMMA QT |
|---|---:|---|
| I²C0 SDA GP4 | 6 | SDA |
| I²C0 SCL GP5 | 7 | SCL |
| 3V3OUT | 36 | V+ / VIN |
| GND | 8 | GND |

The board has its own pull-ups and auto-reset; no extra lead/resistor
needed for this exact short-wire, nominal 100 kHz circuit. Bus capacitance,
rise time, voltage, current, actual display orientation and reset behavior
are unmeasured. Power cycle for the auto-reset before running. The
SDK-linked candidate replaces only the I²C bus setup/write helper:
`i2c_init(&i2c0_inst,100000)`, GPIO function 3, nominal 200 ms
wait, bounded `i2c_write_timeout_per_char_us(..., 20000)` with STOP
and exact byte-count check. It sends the same buffers as model firmware.
USB serial receives result=1 only if all transfers completed, not a readback
or a pixel check. A different module/address is not qualified; a transfer
failure returns 0. Only an actual observed panel and USB transcript can
qualify physical behavior.

## Implemented functional model

`site/ssd1306.mjs` holds 1024 GDDRAM bytes and a column/page pointer;
I²C0 DATA_CMD writes route to it only when the explicitly present
0x3D fixture is addressed, via the existing reset/enable/mux checks.
Existing 0x48 sensor path is retained. Absent target and unsupported read
return controller abort; unsupported command/control/repeated START or
incomplete command faults explicitly. No source-string parsing or scripted
graphics. STOP completes a stream, and controller reset/disable cancels
framing without changing external display RAM. A fresh fixture initializes
zero RAM and display off; physical power-up RAM contents are not assumed
by firmware (it writes every byte).

| Supported command / data | Functional meaning |
|---|---|
| Control 0x00 | Co=0/D-C=0 command stream |
| Control 0x40 | Co=0/D-C=1 data stream, eight vertical bits per byte |
| 0x20 0x00 | Horizontal address mode only |
| 0x21 start end | Column range 0–127, pointer starts at start |
| 0x22 start end | Page range 0–7, pointer starts at start |
| 0xAE / 0xAF | Display off/on, RAM retained |
| Fixed init | D5/80, A8/3F, D3/00, 40, 8D/14, A1, C8, DA/12, 81/CF, D9/F1, DB/20, A4, A6, 2E are accepted for this specific configuration; no model of charge-pump analog behavior, clock, contrast, actual row/column scan or scroll. Other values/commands rejected. |

Horizontal mode increments column and wraps to next page, then wraps
to start page. Each GDDRAM byte is actual transferred data. The browser
renders a logical 128×64 bit grid from the worker snapshot, with the
display on/off gate separate from stored bits. It does not simulate
optical output or claim a physical panel orientation.

The learner initializes, sets the whole address window, writes 8 streams
of 128 data bytes plus control (1024 data bytes total), then turns on.
The bar begins at x=16, y=24 and is 32×16 (512 set bits) by default;
the edit doubles width to 64×16 (1024 set bits) while transferred byte
count and 11 completed transactions remain equal. A width outside
0–112 is rejected before any bus write. The 0x3C wrong-address exercise
returns 0, sets TX_ABRT, produces no data writes and leaves display off.
No real I²C timing or ACK electrical behavior claimed.

## Regression/qualification

Direct datasheet-range tests verify wrap and bit orientation, display
power vs RAM, unsupported controls/commands/ranges, controller reset
and fresh fixture. Actual WASM-compiled starter/edit/zero/max/single-bit/off/out-of-bound/
wrong-address/absent-fixture cases assert the exact independent 1024 bytes
and observed firmware state. Native GCC repeats each case in the
functional model. Native picotool compares generated physical ELF→UF2
bytes. The 16-lab Module 4–7 origin-denied learner journey tests the actual
NACK, then original edited source and rendered SVG bit path; actual
firmware downloads and all 20 wired screen contracts are tested. Current
total is 69 RV32 + 5 ARM + 4 standalone = 78 candidates, all physical
NOT TESTED. Previous 77-pair evidence is historical; the full offline
matrix grows to 78 and the layout matrix to 632. #16/#17/#24 remain open.

This is the first of three separately reviewed #65 bounded projects.
PIO capture and durable logging are not implemented by the display batch.
