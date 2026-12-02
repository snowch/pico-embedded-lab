# Miniature oscilloscope capstone (#28)

## Build it progressively

1. `scope-buffer`: four different ADC inputs and SRAM-to-SRAM DMA, a prerequisite
   rather than a scope.
2. `scope-poll`: repeatedly convert **ADC0**, timer-space 32 samples, save
   actual TIMER0 timestamps in a bounded SRAM buffer, calculate min/max,
   peak-to-peak and the first crossing of an editable threshold.
3. `scope-dma`: enable the eight-word ADC FIFO and DREQ at level one;
   DMA channel 0 reads the fixed FIFO address and writes incremental SRAM
   addresses, paced by ADC DIV. CPU waits for completion, stops conversion,
   checks FIFO status, and measures the captured buffer. No CPU copy per sample.

Both sources expose COUNT (2–64), INTERVAL (100–1000), THRESHOLD (0–4095),
and FALLING (0 or 1). The scope view draws samples and timestamp pairs
read from the real ELF's named `scope_capture` SRAM symbol. It validates
bounds and completion; a failed or partial capture is not plotted.
Choose square, triangle or DC input and rebuild. Source, fixture and edits
persist in local drafts and project JSON. The threshold crossing is
post-capture detection, not a pretrigger circular buffer. With no crossing
the trace is still visible and marked untriggered.

ADC quantisation is nominal 12 bits: 0–4095 counts, approximate volts =
count × 3.3 / 4095. This is not a calibration. Model ticks are retired
instruction ticks, **not microseconds**. The functional ADC continuous profile
uses an integral divider and assumes 48 nominal ADC clocks per model tick,
with a simplified initial conversion and no analog voltage, noise, settling,
clock tolerance, asynchronous bus arbitration or electrical effects.
The fixture changes as a function of the model's monotonic clock; it is
not substituted into the captured buffer. DMA timestamps are nominal
sample positions; polling timestamps really read TIMER0. The firmware
reports acquisition elapsed time separately.

The scoped model accepts continuous ADC0, FIFO enable/DREQ threshold one,
integral ADC divider, and DMA channel 0 with DREQ_ADC (48), word transfers,
fixed ADC FIFO address, incremented SRAM destination and normal count.
Other DREQ configurations and arbitrary MMIO remain rejected. FIFO level,
overflow/underflow and pacing are modeled; this is not a full ADC/DMA model.

## Physical candidate (non-W Pico 2)

Use the same board as both signal source and receiver. Disconnect USB
before wiring, inspect orientation and values, and use only this circuit:

- GP15 / header pin 20 (PWM7B) → 1 kΩ → junction → GP26 / pin 31 (ADC0).
- Junction → 2.2 kΩ → AGND / pin 33.
- USB data cable to an offline-capable host; no external power supply.

The output is nominal 0–3.3 V, attenuated to about 0–2.27 V, with nominal
250 Hz square wave from SDK default 150 MHz system clock and PWM divider
40, TOP 14999, 50% compare. The ADC divider assumes SDK 48 MHz ADC clock;
nominal 250 µs sample interval. This is a simple educational low-voltage
signal, not independently measured. **Never connect mains, high voltage,
5 V, unknown circuits or external equipment.** Resistors are not general
probe protection. [Official Pico 2 pinout](https://datasheets.raspberrypi.com/pico/Pico-2-Pinout.pdf)
and pinned SDK RP2350 ADC/DMA/PWM headers are the reference.

Build the separate physical candidate UF2 in the browser. Back up existing
firmware; copy the generated UF2 with BOOTSEL and open the actual Pico USB
serial terminal using preinstalled local tools. The firmware reports the
captured record once per second (not repeated acquisition). Copy one complete
`SCOPE1,` line and paste it into the physical trace panel, which plots the
reported samples with time axis in µs. The named buffer and real acquisition
code are unchanged; only the physical wrapper sets up ADC pads, PWM test
source and serial reporting. The source is downloadable; physical record
import works offline without Web Serial. Imported records are explicitly
user-provided and not independently authenticated.

## Main qualification queue

- Compare captured sample pairs, trigger, count, changed interval and
  no-crossing trace on model and actual board. Record source/ELF/UF2 hashes,
  board revision, OS/browser, wiring, supply, raw serial record, and
  independent signal/ADC/time measurements where appropriate.
- Check polling elapsed timing and the nominal ADC FIFO rate; separately
  measure the physical PWM source/attenuation. Compare CPU copying versus
  DMA qualitatively, not a claimed throughput benchmark.
- Repeat offline on supported desktop/phone paths, confirm wiring and
  capture error paths. No attached-board run has been observed.
