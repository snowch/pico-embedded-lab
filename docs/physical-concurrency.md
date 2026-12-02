# Physical machine-timer and multicore candidates (#24)

No external components required beyond a non-wireless Pico 2, USB data cable
and offline mass-storage/serial host. Build the physical candidate, save
existing firmware, transfer through BOOTSEL and inspect actual USB serial.
Export the generated physical C **and physical assembly companion** together.
Do not flash the model ELF. Only the physical path uses the following adapters;
the model uses its original editable source and model-specific entrypoints.

- **Machine timer IRQ:** the physical companion uses RP2350 SIO MTIME and
  per-hart MTIMECMP with a rollover-safe 64-bit read and comparator update.
  Enable MTIE and MIE; do not replace the SDK's vector base. A strong
  `isr_riscv_machine_timer` sits in SRAM (.time_critical), within reach of
  the SDK vector's JAL, preserving its external IRQ/USB dispatch. It saves
  touched registers, disables MTIE for one-shot operation, acknowledges the
  comparator, increments the real learner `fired` variable and uses MRET.
  Expected serial result 1 (edit 2); actual interrupt count should remain 1.
- **Multicore mailbox, atomic and reduce:** SDK `multicore_launch_core1`
  loads the real second hart using SDK startup/boot handshake and stack.
  The physical entry records hardware CPUID, runs learner `core1_main`, and
  idles rather than returning. Replace the virtual entry stub only on the
  physical path. Release/acquire ordering uses actual RISC-V fences around
  the shared flag; the atomic lab preserves the original AMOADD.W routine.
  Expected results: 42 / 77, 18 / 20, and 36 / 46 respectively.
  USB reports whether the actual peer ID and completion flag were observed.

The canonical wait loops are adapted to a roughly one-second hardware
TIMER0 raw-low timeout, which returns 0xffffffff instead of reporting
success if the flag never arrives. The SDK boot handshake itself is not
bounded by that wait. The original timer companion / multicore model entry
and canonical publication/wait idioms are required by the physical adapter;
arbitrary structural edits to those helpers are rejected. Learner challenge
edits compile in the same offline WASM toolchain as other profiles.

Native disassembly checks the actual machine timer vector destination,
MRET, multicore SDK launch, physical fence and AMO instruction; official
picotool independently converts the same browser-generated ELF to UF2.
These checks do not establish IRQ latency, multicore scheduling, ordering
under all programs, or execution on a real board. Record exact firmware
hash, board revision and actual USB serial output following
[the evidence protocol](physical-firmware.md). All actual physical results
remain pending.
