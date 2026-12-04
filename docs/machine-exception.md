# Bounded machine exception and interrupt contract — #66, batch 2

**Preview: no connected Pico 2, physical interrupt timing or boot observations.**
This is a functional program-entry teaching model. No operating system,
security environment, user-mode transition, arbitrary fault recovery,
general interrupt controller or full-chip/Thumb exception model is provided.

## Independent sources and scope

- Pico SDK 2.3.1, commit
  [079c6f39023649b154152db30f1d781e884879bc](https://github.com/raspberrypi/pico-sdk/tree/079c6f39023649b154152db30f1d781e884879bc):
  [RP2350 rvcsr.h](https://github.com/raspberrypi/pico-sdk/blob/079c6f39023649b154152db30f1d781e884879bc/src/rp2350/hardware_regs/include/hardware/regs/rvcsr.h)
  specifies CSR addresses, MSTATUS reset, MPP/MPIE/MIE bits, MIE.MTIE,
  MCAUSE interrupt and M-ECALL codes, and MTVEC modes.
- [Pinned Hazard3 implementation](https://github.com/c1570/rp2350js/tree/b0d4cd4494bf80ee5497934113276da66e73f954)
  CPU `trapEntry` and `execSystem` implement actual CSR/state transitions.
  The upstream `src/riscv/test/opcodes.spec.ts` ECALL/MRET case explicitly
  checks MCAUSE=0xb, MEPC=faulting instruction and MRET restoring MIE.
  This project does not adopt broad upstream peripheral or exception behavior.
- [RISC-V privileged architecture](https://docs.riscv.org/reference/isa/priv/machine.html):
  M-mode trap status, machine ECALL, machine timer interrupt and trap return.
- SDK [crt0_riscv.S](https://github.com/raspberrypi/pico-sdk/blob/079c6f39023649b154152db30f1d781e884879bc/src/rp2_common/pico_crt0/crt0_riscv.S)
  supplies the physical exception vector slot and separate timer/external
  interrupt slots. Actual native disassembly checks the candidate vector jump.

| Profile | Allowed teaching contract |
|---|---|
| Ordinary RV32 | No privileged instructions or traps. Unsupported instructions continue to stop explicitly. |
| Machine timer | Existing isolated direct SRAM vector, MTIE/MIE, mtime comparator, cause 0x80000007, MRET. Independently test both enable gates, saved interrupted PC and resume without an artificial +4. ECALL is now exclusive to its separate profile. |
| Machine ECALL | Single core, M-mode only, direct aligned SRAM mtvec, 32-bit ECALL cause 11, MSTATUS/MCAUSE/MEPC/MTVEC reads, only MIE set/clear, aligned SRAM mtvec write outside handler, aligned SRAM mepc write in active handler, MRET from active machine trap. No nesting, timer MMIO, other causes/CSRs, vectored model or privilege switching. |

The count and trace are derived from actual trap entry. Handler SRAM
captures MCAUSE=11, the saved ECALL PC, masked MSTATUS (0x1888),
programmed return PC, actual resumed AUIPC PC, MIE before ECALL,
masked post-MRET MSTATUS, handler/resume counts and completion flag.
No completed readbacks are shown if the program rejects invalid input
or has not finished. The starter and edit both execute exactly one
synchronous trap.

| Prior MIE | Handler MPP/MPIE/MIE | Post-MRET MPP/MPIE/MIE | Return |
|---|---|---|---|
| 0 | 0x1800 | 0x0080 | 0 |
| 1 | 0x1880 | 0x0088 | 1 |

The handler accepts only cause 11 and the known 32-bit ECALL instruction
address, increments MEPC by four, verifies the actual resumption using
AUIPC, and the routine restores the caller's original MIE. Invalid
selection 2 returns 0xffffffff with no trap or completed readback. The
timer interrupt is asynchronous and must resume its interrupted PC,
not skip an instruction. Tests genuinely assemble, step and compare
both cases; these are modeled instructions, not measured latency.

## Physical candidate

Standalone non-wireless Pico 2, compatible data cable and offline host;
no external GPIO connections. Save existing firmware before BOOTSEL
transfer. Model mtvec setup is replaced with an empty helper; common
request/handler code is linked into the genuine SDK RAM exception slot
`isr_riscv_machine_exception`. The SDK's vector table, timer and external
IRQ dispatch remain separate and intact; no replacement of SDK mtvec,
boot ROM or startup. The candidate temporarily changes MIE and restores
it; checks real handler registers before the repeated USB result.
Unexpected cause/PC deliberately fail-stops rather than skipping arbitrary
faults. If no USB report, record failure and reset the board. The physical
adapter rejects substantive changes to the prepared assembly companion;
the C request is genuinely editable and recompilable.

Expected only: repeated result=0x00000000 (challenge 0x00000001);
invalid/failed checks return 0xffffffff or fail-stop on an unexpected
exception. No actual physical execution/serial or latency observation.
Actual firmware candidate packaging is not proof of boot or execution.
Connected physical qualification (#16/#17/#24) remains final.
