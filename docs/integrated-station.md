# Module 15 integrated environmental station (#64)

**Software preview only. Connected Pico 2 operation remains NOT TESTED.**

The existing `station-location` screen now completes the capstone; its stable
ID, prerequisites (`station-sensor`, `station-storage`) and module order
are unchanged. No new lesson is needed. The original constant-record exercise
has been replaced by a real compiled application. No live location, network,
radio, real credential or real encrypted transport is used.

## Actual application

1. Acquire one ADC0 conversion. The one-slot pending record is held in named
   firmware SRAM `station_state` (six 32-bit words). The raw sample is
   retained even when the synthetic fix is invalid.
2. Consume the prepared RMC frame over the model UART; require valid frame
   checksum, RMC prefix, A status and exactly six in-range UTC digits.
   Invalid, void, malformed, impossible UTC or partial frames return before
   any SPI/submission attempt. This is a bounded teaching fixture parser,
   not a full geographic position/receiver validity or accuracy check.
3. Quantize the 12-bit sample to an eight-bit code (`raw / 16`) and pack
   `code * 100000 + UTC_seconds`. With raw 2080 and synthetic 12:00:00 the
   result is 13,043,200. With count 4095 and 23:59:59 it is 25,586,399.
   Both fit in the local practice protocol's eight-digit decimal field;
   no location coordinate is packaged or submitted.
4. Write four little-endian bytes to addresses 0–3 of volatile SPI SRAM,
   each via an actual select/write/deselect sequence. Retrieve all four in
   separate read transactions. The recovered value must match the computed
   record before transmission. The modeled transaction count is eight;
   the SRAM bytes and state words are inspectable from executed code.
5. Up to three registration/submission attempts: first registry response
   is searching; second is registered but the first SEND is rejected and
   causes fixture interruption; third registers, uses the publicly known
   toy LAB token, and sends the read-back number. The exact bounded
   reply must be `+ACK:<same number>\r\nOK\r\n`. Only then clear pending.
   The learner edit reduces the attempt limit to two: the same stored
   record remains pending, no accepted practice record. A different ADC
   count genuinely changes the readback and submitted number.

| State word | Meaning |
|---|---|
| RAW | Actual ADC code (0–4095) |
| UTC | Synthetic seconds since midnight, 99999 = invalid fixture |
| READBACK | Reassembled four-byte SPI record; zero if not read |
| PENDING | 1 = retained, 0 = exactly acknowledged |
| SENDS | Count of actual submission commands issued |
| STATUS | 0 running/uncompleted, 1 invalid fix, 2 storage mismatch, 3 exhausted bounded attempts, 4 acknowledged |

The UI displays the ADC and SPI device counts, the inspected SRAM word
values, actual UART command history and actual fixture accepted-record list.
No source matching, precomputed output or fake acknowledgment exists. The
return flag is a comparison of the executed reply; the state and list
distinguish no submission, rejected submission, and local acceptance.
A deliberately mismatched ACK comparison demonstrates that a fixture can
accept a value even while the firmware keeps the pending flag. This is not
an exactly-once protocol; there is no deduplication, timeout guarantee,
durable restart/retry queue, cryptography, or production delivery semantics.
Reset/power loss discards/reinitializes the pending record; the SRAM is
volatile. This is one acquisition run, not a continuous logger.

## Matching physical candidate, existing reviewed circuit only

Same 23K256-I/P 3.3 V SRAM and ADC0 potentiometer wiring as
`station-storage` (see [reviewed pin and manufacturer crosswalk](hardware-authoring-qualification.md)
and [physical serial](physical-serial.md)). No new external component/device
choice, no UART jumper, GNSS receiver, or modem. Reuse actual SDK SPI0
mode 0, 1 MHz nominal, GPIO4 RX/5 SIO CS/6 SCK/7 TX, and ADC0 GP26.
The physical SPI helper inserts the real high address byte and initializes
byte mode. GP26/AGND/3V3 pot connections are the existing circuit;
the physical ADC value is not the virtual slider count.

The offline candidate replaces *only* the virtual UART fixture setup with
the local board-side replay routine and the SPI setup with real SDK SPI
transfers. The application reads actual ADC0 and actual SRAM readback,
and reports its six actual state words repeatedly over the separate USB
stdio as `STATION1,raw,utc,record,pending,sends,status` plus existing
`result=0x…` output. No radio or live service is contacted. The fixture
acknowledgment is synthetic even on the real board. Download/export
generated source and architecture-specific candidate UF2; never flash the
model ELF. Transfer, boot, ADC voltage, SRAM bus and serial observations
are still unverified; #16/#17/#24 remain open. The physical startup
adapters require the unchanged starter UART/SPI support helpers, just as
the existing serial/replay candidate profiles do.

## Qualification contract

- Complete 77-profile count unchanged, one more wired screen (19 total)
  reuses already reviewed wiring; browser table/diagram/keyboard audit
  expanded accordingly. All candidate status remain **NOT TESTED**.
- Actual WASM RV32 starter and challenge checks, ten independent cases
  for ADC extremes, midnight/last second, void/checksum/truncated/invalid
  UTC fixes, unregistered and failed submission, wrong storage address,
  mismatched ACK. Assert exact readback/actual stored bytes, pending state,
  send count, completed return and accepted-record list.
- Native GCC checker builds those ten cases as well as canonical pairs
  and runs the actual generated RV32 code in the same functional model.
  Existing native physical SDK/picotool candidate checks and 77-pair
  offline matrix retain their scope.
- Browser origin-denied learner journey builds starter, edit and separate
  physical candidate, also changes ADC to 1000 (record 6,243,200), edits
  read address (retains with storage mismatch and no commands), and edits
  fix gate (no SPI/commands). Inspect the real learner fields, original
  source guide, layout and access constraints across viewport/theme projects.
  No claims of native device or real network behavior.
