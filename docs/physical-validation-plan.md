# Connected Pico 2 final qualification queue — #24 / #16 / #17

**All 82 profiles: NOT TESTED. No observed board, USB transfer, signal,
peripheral, timing or retention result.** This is a practical test plan,
not a physical test report. It follows the reviewed final software scope
after exact-main deployment `53469808e3814c55db865b93b4e224b8e92219e0`
([CI 47316004576](https://github.com/snowch/pico-embedded-lab/actions/runs/47316004576)).
Use the [machine-readable queue](evidence/main-5346980/physical-queue.json)
for each exact route, authoring source/edit SHA-256, expected candidate
output, exact reviewed components, wiring, setup, browser UF2 SHA-256 and
same-ELF native comparator. Those are **software** evidence. Every actual
observation field is null. Never flash a model-entry ELF.

## Prerequisites and stop conditions

- Use a non-wireless Raspberry Pi Pico 2 (RP2350), compatible data USB
  cable, supported desktop OS and browser, local serial terminal and
  appropriate installed headers. Pico 2 W is unqualified. Identify exact
  board revision, cable, host and browser; back up firmware and data
  before transferring anything. Check the course release, source and
  physical architecture (RV32 vs ARM Secure) for every build.
- Prepare verified offline runtime and an offline local serial terminal
  *before* disconnecting network access. Ensure adequate storage and
  local BOOTSEL mass-storage support. On the actual supported device,
  confirm transfer, eject/reboot, serial reconnect and actual observation
  independently. Do not equate simulated Chromium viewport with a tested
  phone. Attempt a supported phone workflow where feasible; record OS,
  browser, USB adapter, power/host support, downloaded bytes, transfer
  and observed result or exact blocker. Do not bypass OS permissions.
- Disconnect USB before changing fixture. Use only the exact reviewed
  pinout/parts in the queue and current lesson hardware section. Check
  pin orientation, ground and 3.3 V circuit with power disconnected;
  avoid 5 V GPIO, external unknown signals, mains, high voltage, and
  unknown equipment. Do not make improvised substitutions. Do not connect
  equipment to the scope or PIO capture fixtures beyond the documented
  same-board connections. No GNSS or modem module, SIM, network service,
  personal location or live credentials is needed for the replay labs.
- If the fixture, board, pinout, supply, USB device, candidate hash or
  architecture is uncertain, stop that row and record **BLOCKED**. Do
  not infer a hardware pass or continue with unsafe wiring. If a result
  differs, record **FAIL** with actual trace and isolate the cause.
  Expected output depends on real input and documented hardware adapters;
  a virtual synthetic ADC count, nominal ticks, simulated position or
  practiced token is not a required real-world measurement.

## Practical grouped sequence

Use one dedicated board with fixtures removed between groups; repeat
BOOTSEL with actual starter and edited UF2 for every profile. Grouping saves
rewiring, not individual evidence. The queue has exact per-row wiring
and firmware hashes and can be filtered by group identifier. No group
assumes all devices connected at once.

| Group | Profiles | Practical observation |
|---|---:|---|
| 01-smoke-onboard | 12 | Start with baseline/general onboard LED/USB candidate on standalone board, then GPIO25 isolation/output and timer/PWM/PIO examples. Record LED and actual serial return where defined; programmed counts are not measured waveforms or servo/audio behavior. |
| 02-rv32-core | 26 | No external connections; real firmware boots and returns actual integer/memory/DMA/algorithm outputs. Clock-reset and ECALL report actual register-derived result, not calibrated frequency/latency. |
| 03-arm | 5 | Match ARM Secure family and BOOTSEL transfer separately; record real return/register-derived observation or onboard LED. No claim of broader Thumb exceptions. |
| 04-concurrency | 4 | Record actual machine timer one-shot and core-1 completion/atomic/shared publication reports. No physical throughput or general memory-consistency inference. |
| 05-replay | 12 | Actual physical CPU executes synthetic local parser/modem protocols; record actual results with fixture version. No attached receiver/network, real GNSS fix, RF or encrypted service. |
| 06-button | 3 | GPIO3 button, exact resistors and pull-down; verify both prescribed input states and starter/edit. Disconnect before wiring changes. |
| 07-leds | 2 | Serial latch first; optional reviewed individual current-limited LEDs. Claim visible pattern only if actually observed, and record whether optional parts used. |
| 08-analog | 5 | Exact per-lesson 1/2/3-pot fixtures; internal temperature sensor uses no wires. Record actual input position/raw ADC and outputs; do not equate synthetic counts with real voltage or calibration. |
| 09-uart | 2 | GP0 TX through 1 kΩ to GP1 RX; add documented station pot only for station-sensor. Actual RX/USB report, ADC sample and error behavior. |
| 10-tmp102 | 2 | Exact TMP102 package/breakout, pull-ups, decoupling and ADD0 low. Actual 0x48 read and absent-address 0x49 error; record temperature-dependent raw bytes. |
| 11-oled | 1 | Exact Adafruit #326 STEMMA QT revision and 3.3 V wiring. Actual visible starter/edited bar and USB transfer-status flag separately. |
| 12-spi-sram | 4 | 23K256-I/P, exact CS/HOLD/power and capacitor; add pot only for station/storage-location. Real readback and ADC-derived sample plus local replay status, no durability or network claim. |
| 13-fram | 1 | Dedicated Adafruit #1895 Rev B MB85RC256V, exact 3.3 V wiring; only bytes 0–9 used. Starter/edit record recovery, then additional read-only candidate with the same FRAM after USB power cycle; record actual outcomes. No general atomicity or power-fail guarantee. |
| 14-pio-loopback | 1 | GP15 through 1 kΩ series resistor to GP3 passive input; actual PIOCAP1 line and actual sampled pattern. No external source or measured sample rate. |
| 15-scope | 2 | Exact same-board PWM GP15 / 1 kΩ / 2.2 kΩ divider to ADC0/AGND; actual SCOPE1 record, actual values and elapsed timer/counts; never connect a probe to unknown equipment. Import supplied trace as distinct user-provided data until independently recorded. |

Total **82** profiles × starter and edited versions = **164 planned
physical candidate executions**, plus one FRAM read-only retention
candidate. This is a target queue, not a completed count. Re-run any
required physical fixture/input/error cases separately, including actual
noncrossing/trigger behavior for scope and actual missing device/invalid
record cases where the relevant lesson permits. If a reviewer later
accepts justified equivalence rather than every individual execution,
document exact representative hashes, why the paths are equivalent, and
which actual observations cover each row; otherwise keep untested rows
open. Do not substitute packaging or model tests for these observations.

## Evidence record for each attempted variant

Capture a real offline browser build and candidate download on the actual
host. Compare downloaded SHA-256 to the archived browser hash when
building the *same exact release/source*. If a later reviewed release or
source differs, document exact commit, version, sources and new hash; do
not reuse the old hash or old results. Record complete exported physical
C/assembly/PIO and ELF hashes (the queue's authored source hashes are not
hashes of the target-specific generated wrapper). Do not store private
host secrets, credentials, personal locations or unnecessary identifiers.

Use one evidence record per attempt (fields below intentionally blank).
Retain raw local serial text, photographs of safe wiring and visible
outputs where appropriate, capture files and exact measured values/units
rather than reconstructing from expected output. Label actual measurement
instrument/calibration status. Review independently before changing
qualification status.

```json
{
  "profileId": null,
  "variant": null,
  "status": "NOT TESTED",
  "releaseCommit": null,
  "releaseManifestVersion": null,
  "authoredSourceSha256": null,
  "exportedPhysicalSourcesSha256": null,
  "physicalElfSha256": null,
  "downloadedUf2Sha256": null,
  "architectureAndFamily": null,
  "boardModelAndRevision": null,
  "hostOSBrowserAndVersion": null,
  "hostCableAdapterAndOfflineTransferMethod": null,
  "offlineInstallationAndLocalBuildObserved": null,
  "bootselTransferAndRebootObserved": null,
  "fixturePartsAndWiringEvidence": null,
  "actualInputOrFixtureConditions": null,
  "expectedPhysicalResult": null,
  "observedSerialLedDisplayOrCapture": null,
  "measuredValuesUnitsAndInstrument": null,
  "rawEvidenceReferencesAndHashes": null,
  "attemptedUtc": null,
  "operatorAndIndependentReviewer": null,
  "notesAndFailureOrBlocker": null
}
```

A real pass requires matching physical target, actual offline build and
transfer, actual observation appropriate to the authored objective, and
independent evidence review. Keep #16/#17/#24 and other physical-dependent
milestones open until that evidence exists. Record results in a new dated
physical evidence directory linked to #24; do not overwrite the immutable
software archive or mark this queue complete from expected values.
