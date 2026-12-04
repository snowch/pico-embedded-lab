# Hardware instructions and authoring software qualification (#63, #68)

**Preview, NOT TESTED on connected physical hardware.** This review checks
the *instructions*, generated software and download contracts; it does not
establish electrical operation, hardware timing, calibration or transfer.

## Independent circuit review

On 2026-12-03, downloaded and read the following manufacturer documents
(not inferred from virtual results or generic breakout pictures). The Pico
pinout is a graphical PDF; inspected its rendered header diagram. Recorded
SHA-256 identifies the documents consulted:

- [Raspberry Pi non-wireless Pico/Pico 2 pinout](https://datasheets.raspberrypi.com/pico/Pico-2-Pinout.pdf):
  `096c585ec87c0fe1473ffb110fdccd39ca5ca508f08bf26f842d99fdbc365c45`.
- [TI TMP102 SBOS397I, revised June 2024](https://www.ti.com/lit/ds/symlink/tmp102.pdf):
  `c9da6620ef95f75ce94372f670a84d168e05922dd32cebfaa6517083f15ebfaf`.
  Table 4-1 (SOT-563), table 6-4 (address), section 6.5.2
  (two-byte result), section 7.2.1 (pull-ups and bypass).
- [Microchip 23X256 DS22100F](https://ww1.microchip.com/downloads/en/DeviceDoc/22100F.pdf):
  `b35c23fd09f38f12f033d809ced3caca1a7c5e40813c52cabe7a7307e178584f`.
  Pin Function Table, table 1-1 (23K256 2.7–3.6 V), section 2
  (SPI instructions, 16-bit address, HOLD high during access).
- [Pico SDK 2.3.1](https://github.com/raspberrypi/pico-sdk/tree/079c6f39023649b154152db30f1d781e884879bc):
  local pinned checkout, `src/boards/include/boards/pico2.h` (LED25,
  VSYS monitor GP29), `src/rp2350/hardware_regs/include/hardware/regs/io_bank0.h`
  (per-pin function selections), ADC/pad register headers.

The following crosswalk covers every existing wired screen (17 canonical,
one standalone). Pin numbers are **physical header positions**, not GPIO
numbers. For passive components the existing generic component specifications
are used; select ordinary low-current indicator LEDs/resistors rated for
3.3 V educational circuits. There is no qualified specific LED or pot model.

| Existing screens | Pin/connection review | Actual source/adapter comparison |
|---|---|---|
| button-c, pio-input, baseline:input | GP3 pin 5; 3V3OUT 36, GND 3; normally-open switch with 1 kΩ series and 10 kΩ pull-down. Both pull-down and switched high are explicit; not a debounce qualification. | C `init_pin(3,0)`, PIO `pio_init(25,3)` and IN PINS, standalone GPIO3_CTRL/pad and SIO bit 3. |
| counter, traffic-state | GP0/1/2/3 pins 1/2/4/5 (traffic uses first three), each optional LED with own 330 Ω series resistor and common GND pin 3. At 3.3 V even ignoring LED drop the resistor limits nominal current to 10 mA; actual current/brightness not measured. | C initializes GPIO 0–3 or 0–2 as outputs, masks 15 or 7. Latch observation doesn't prove pad voltage. |
| adc-one-shot, adc-scale, photo-threshold, scope-buffer | ADC0/1/2 GP26/27/28 pins 31/32/34; 3V3OUT 36, AGND 33; one 10 kΩ linear pot and 1 kΩ series per used channel. One-shot starter/edit use channels 0/1; scope-buffer uses three external pots and board VSYS/3 (ADC3, GP29), not a fourth external ADC pin. | `sample(channel)` shifts channel into ADC control; photo-threshold uses ADC0; scope-buffer samples 0–3. Physical adapter configures ADC pads 26–28. No photodiode or measured light calibration. |
| uart-terminal | GP0 TX pin 1 through 1 kΩ to GP1 RX pin 2, no external UART supply. | SDK UART0 115200, FUNCSEL 2 for both; actual wire RX separate from USB serial report. |
| i2c-sensor, i2c-nack | GP4 SDA/GP5 SCL pins 6/7; 3V3OUT 36, GND 8. TMP102 SCL 1, GND 2, unused open-drain ALERT 3, ADD0 4 to GND, V+ 5, SDA 6. 4.7 kΩ pull-ups to 3.3 V (~0.7 mA each), 10 nF supply bypass per TI recommendation (corrected from 100 nF in prior UI). Use bare SOT-563 adapter, not an assumed breakout pin order. | SDK I2C0 100 kHz, FUNCSEL 3; writes pointer and reads two bytes, returns upper byte. Address 0x48 grounded ADD0; 0x49 absent only with no other device attached. |
| spi-read, spi-log | GP4 RX pin 6→SO 2, GP5 SIO CS pin 7→CS 1 (+10 kΩ pull-up), GP6 SCK pin 9→SCK 6, GP7 TX pin 10→SI 5; 3V3OUT 36→VCC 8/HOLD 7; GND 8→VSS 4; NC 3 open; 100 nF supply bypass. Correct 23K256-I/P, not lower-voltage 23A256. | SDK SPI0 1 MHz mode 0, FUNCSEL 1 for RX/SCK/TX; SIO CS bit 5. Actual write and separate read, 16-bit address. SRAM is volatile. |
| scope-poll, scope-dma | GP15 PWM7B pin 20 through 1 kΩ to GP26 ADC0 pin 31, 2.2 kΩ from junction to AGND 33; nominal divider 3.3 × 2.2/3.2 ≈ 2.27 V. Only same-board signal, not an external probe. | SDK pin-function table confirms GP15 FUNCSEL 4 PWM7B; physical setup writes slice 7 compare B and ADC pad setup. Acquisition uses ADC0 (poll or ADC FIFO DMA). Nominal rate not measured. |
| station-sensor, station-storage | Combine UART loopback or SPI SRAM above with one ADC0 pot (3V3OUT/AGND/GP26). No shared GPIO conflicts, no real GNSS or network device. | Same SDK adapters and ADC0 sample; actual data is categorized or read back from volatile SRAM. |

All other 59 candidates explicitly require no additional components (internal
sensor, onboard LED, synthetic replay, CPU/runtime etc.). Existing replay
profiles do not exercise real GNSS, modem or encrypted transport. All 77
retain the non-wireless Pico 2 and NOT TESTED status; do not extrapolate to W.
The supply/return connections, pin-table directions and resistor values above
are a paper review, not a breadboard validation. See
[physical serial](physical-serial.md), [oscilloscope](oscilloscope.md) and
[physical assembly](physical-assembly.md) for target-specific limitations.

## Regression and authoring contract

`tests/wiring-contract.mjs` independently enumerates all 18 wired screens and
their exact header/signal/component connections. `tests/hardware.test.mjs`
checks all 77 profiles including no-wiring cases and generated physical source
pin selections. New circuits must add independently sourced rows, compare
actual starter/challenge and physical-adapter pin selections, list all parts,
and include diagram/table/setup before learner actions. A model pin or
fixture is not a compatible physical module.

`tests/browser/hardware-authoring.spec.js` checks 18 screens × four Playwright
viewport/theme projects: visible diagram/table, all cell label bounds,
keyboard traversal/scroll, no document overflow, scoped WCAG axe audit and
screenshots. This is desktop Chromium with mobile viewport emulation, not
mobile devices or screen-reader user testing. The preformatted diagram has
its own keyboard-focusable scroll region; the identically scoped connection
table provides the detailed text alternative.

The prefixed origin-denial test uses a real local static server under
`/pico-embedded-lab/`, verified cache installation, independent server denial
and Chromium offline. It checks all six favicon links, HTTP status/MIME,
decoded local image and exact bytes, manifest hash and offline access.
The original board silhouette uses the course header green palette and no
external font/image dependency. Headless Chrome tests icon resource loading,
not the native browser tab strip; actual desktop/mobile tab rendering is
still a manual visual check.

The same test captures real browser download events, filenames, exact blob
versus downloaded file SHA-256, UF2 family/ELF architecture, editable source
and project JSON, stale artifact revocation, cancellation and fresh build.
Representative profile types are shared, analog, serial, replay, concurrency,
scope, ARM Secure and standalone RISC-V. The existing 77 starter/challenge
origin-denial matrix remains independent. Existing compiler recovery tests
cover forced timeout/error/retry/cancel paths.

## Software budgets and reproducibility

Run `npm test`, `npm run prepare:offline`, then
`CHROMIUM_PATH=/usr/bin/chromium npx playwright test tests/browser/hardware-authoring.spec.js`
(or omit CHROMIUM_PATH with Playwright-installed Chromium). The generated
release manifest reports bytes and hashes, and the browser audit requires a
20 MiB maximum complete runtime cache (excluding corresponding-source
archives) and 35 s max per candidate including UI transition (30 s build
worker deadline plus test margin). Existing model execution deadline is
30 s. The tests attach actual layout elapsed times per screen/viewport,
artifact sizes, build times, release size and download digests as JSON.
These are reproducible software budgets, not measured handset performance.

If a browser blocks or changes automatic downloads, use an updated supported
desktop browser with ordinary local file downloads enabled; keep the
candidate UF2 and generated source separately from model ELF. The project
JSON preserves learner source, companion editors and virtual inputs. A
candidate download is not USB mass-storage transfer. Android/iOS file
handling, browser compatibility, actual device execution time/memory, USB
enumeration, BOOTSEL copy and connected Pico 2 observations remain
unqualified. The #17/#24 physical gates remain open.


**#64 follow-up:** The #63 counts above are its original audited release. The integrated station reuses the exact station-storage 23K256/pot circuit, adding the 19th wired screen without new components or a new lesson. See [integrated station](integrated-station.md). All 77 physical candidates remain unverified.
