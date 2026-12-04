# #65 (2/3) — bounded PIO digital capture

**Software preview. Connected Pico 2 execution and electrical behavior NOT
TESTED.** New Module 9 lab `pio-capture` extends the one-bit PIO input
prerequisite into a real sample sequence. This is an educational,
handshaken logic capture, **not** a calibrated free-running logic analyser.

## Exact proposed physical circuit and reference review

Only a non-wireless Raspberry Pi Pico 2, one 1 kΩ resistor and short jumper
wires/installed headers. Disconnect USB before wiring; connect **GPIO15
physical pin 20 → 1 kΩ resistor → GPIO3 physical pin 5**. Both pins are on
the same board; no external ground/supply, voltage, signal generator,
5 V, mains, or unknown equipment is connected. The resistor is a series
current-limiting measure, not general input protection. The firmware clears
both SIO output enables and the GP15 latch before configuring the pads,
then enables GP15 only. GP3 has internal pull-down, input enable and output
disable; no PIO output or synchronizer bypass. GP15 is driven low and
SM0 disabled at completion or bounded failure. Missing jumper should
produce sampled lows and a mismatch count, not a fabricated waveform.

Review circuit/profile independently in the PR before publication; no
scope expansion to external devices.

- [Raspberry Pi Pico 2 pinout](https://datasheets.raspberrypi.com/pico/Pico-2-Pinout.pdf),
  independently visually reviewed #63: GP15 pin 20, GP3 pin 5.
- [RP2350 datasheet](https://datasheets.raspberrypi.com/rp2350/rp2350-datasheet.pdf)
  downloaded 2026-12-04 SHA-256
  `b048edd5bed92643912697e04c70f3e482c9b7db88375863d21faf1cae09c537`.
  §11.2.3 shift registers/FIFOs, §11.4.5 IN, §11.4.6 PUSH,
  §11.4.7 PULL, §11.5.6.2 mapping via IN_BASE, §11.5.6.3 two-flop
  input synchronizers; no bypass or timing assertion. GPIO digital
  input is routed with GP3 PIO0 function, with pad output disabled.
- [Pinned Pico SDK 2.3.1](https://github.com/raspberrypi/pico-sdk/tree/079c6f39023649b154152db30f1d781e884879bc),
  RP2350 `io_bank0.h` GP15 SIO FUNCSEL=5 and GP3 PIO0 FUNCSEL=6, `pads_bank0.h`
  OD/IE/PDE, `resets.h` PIO0 reset bit 0x800, `sio.h` output
  set/clear and OE set/clear, `pio.h` SM0 CLKDIV/EXECCTRL/SHIFTCTRL/
  PINCTRL offsets 0xC8/CC/D0/DC, TXF0 0x10, RXF0 0x20, FSTAT
  TXFULL bit 16 and FLEVEL RX0 bits 7:4. Raw register source uses
  these values and real pioasm output, linked separately with SDK startup.

## Actual acquisition and visual evidence

The C starter resets PIO0, configures the pads and state machine,
loads three actual pioasm-generated instructions, and enables SM0.
For each of 32 sample slots it holds GP15 at a level, waits a bounded
number of volatile CPU loop iterations (not calibrated time), writes
one TX FIFO token and waits for RX with a bounded poll count. The
actual assembled PIO program is:

```pio
pull block
in pins, 1
push block
```

Blocking PULL means no sampling happens until the CPU token. IN shifts
one GPIO3 bit into ISR (left shift); PUSH stores the result in RX and
clears ISR. The CPU reads the actual RX word and stores it in
`capture_bits[32]`. It counts transitions from adjacent captured
bits, not the requested stimulus variable. The stimulus comparison is
used solely for mismatch reporting. GPIO3 model input resolves actual
GP15 pad output when the explicit capture loopback fixture is enabled;
isolated/non-output pads do not magically generate a high. No analog
voltage, electrical thresholds, contention, physical synchronization
latency or wall time are modeled.

The UI obtains the named SRAM words via actual ELF symbols and the
bounded inspection API (now up to 32 words per descriptor, previously
16). The waveform is drawn solely from validated captured bits.
Horizontal coordinate is sample index 0–31, not seconds; the PIO and
CPU advance in the existing functional instruction-tick model. The
physical source holds across the token exchange to allow input
synchronizers, but neither settling nor actual hardware sample intervals
are qualified.

| Actual firmware state | Starter | Learner edit |
|---|---:|---:|
| Level run length (source) | 4 slots | 2 slots |
| Captured sample count | 32 | 32 |
| Captured bits | 00001111000011110000111100001111 | 00110011001100110011001100110011 |
| Adjacent transitions / returned count | 7 | 15 |
| Mismatches | 0 | 0 |
| Capture status | 1 | 1 |

State word contract `capture_meta[4]` = count, transitions, mismatch,
status. Status 0 means in progress, 1 complete match, 2 complete
mismatch, 3 bounded timeout/invalid RX word, 4 invalid source run length.
Run length outside 1–32 returns 0xffffffff before enabling output.
A missing link / isolated source produces 32 actual zeros, 16
mismatches, zero transitions, status 2. Changing PIO PUSH to PULL
stalls without RX, returns timeout status 3 and zero samples. Unsupported
PIO opcodes fault in the model. No false completed result on a budget
pause or invalid SRAM capture.

## Matching offline candidate and supplied serial view

Physical SDK-linked candidate uses the same editable C and actual PIO
assembly, not model ELF. The wrapper reports the actual captured SRAM
as `PIOCAP1,status,count,edges,mismatch,bits` over USB serial along
with result. For example, an *expected* starter line is
`PIOCAP1,1,32,7,0,00001111000011110000111100001111`.
No actual serial output is known yet. The local paste panel validates
bounded counts, binary bits, recomputed transition count, state
consistency; it plots the supplied record independently of the
virtual challenge. Imported text is user-supplied, not independently
verified physical evidence. Synthetic test records exercise this
parser only. Never flash model ELF, and do not claim actual Pico
transfer, PIO timing or digital measurement until connected testing
(#16/#17/#24).

## Software qualification contract

Actual WASM and native GCC/pioasm starter/edit plus seven independent
cases (one/whole-length, invalid bounds, missing link, isolated source,
missing PUSH) assert exact SRAM bit arrays, status/count, actual exit
and native/wasm PIO assembler agreement. Unit tests reject unsupported
instruction and invalid serial records; output is disabled/low after
capture. Browser 13-lab DMA/PIO/multicore/scope origin-denied journey
exercises real missing-PUSH timeout, restored starter and edited
captured bits/path, scoped accessibility, valid/invalid supplied
serial imports and real offline candidate builds. Existing download
and wiring audits extend to 21 wired screens; full course is now 70
RV32 + 5 ARM + 4 standalone = 79 candidate profiles, 640 layout
configurations. All physical rows remain NOT TESTED. Prior exact-main
evidence is historical; no deletion or weakening.

Persistence follows as the third focused #65 sub-batch; broader clock,
startup and exception teaching scope remains #66.
