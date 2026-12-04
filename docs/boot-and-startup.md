# Module 0 and source-to-silicon foundations (#42)

The first seven required topics form one prerequisite sequence. Existing IDs, URLs, draft storage and completion keys are retained; four new canonical lab IDs extend the course to 68 RV32 + five Thumb labs, plus four original assembly experiments (77 screens). Existing untouched drafts are not overwritten; older C return / memory-layout drafts without the optional new companion still work as their old programs, or the learner may explicitly Restore starter.

| Position | ID / language | Actual evidence | Physical counterpart (expected only) |
|---|---|---|---|
| 0.1 | boot-first / assembly | GNU assembly object, ELF entry, Build & step before execution, actual first instruction bits/PC/a0 and terminal result 12 → 14 | SDK calls the same edited instructional body; model-only entry/hold converted to ABI-safe function entry / return |
| 0.2 | boot-stack / C and prepared assembly startup | model sp=0 at entry; actual LUI sets sp=0x20082000, actual call sets ra, lowest observed sp during C stack use, return 24 → 32 | SDK prepares its own stack, calls the C body and reports result |
| 1.1 | c-return (existing ID) / C and assembly | distinct actual C and startup/companion objects, linked ELF and disassembly; independent stored assembly sum and C return 42 → 30 | same editable C and assembly helper linked with SDK |
| 1.2 | sections-layout / C and assembly | actual .text/.rodata/.data/.bss addresses, ELF LOAD file/memory lengths, actual assembly load of constant; explicit section attribute for TCC/GCC portability; return 21 → 27 | real SDK flash and SRAM section/segment metadata and actual linker script |
| 1.3 | memory-layout (existing ID) / C and assembly | actual SRAM words at entry (12,0) captured before any instruction; after code updates BSS and assembly loads initialized data, return 17 → 20 | actual SDK startup normally copies initialized data and zeros BSS; physical run unobserved |
| 1.4 | uf2-transfer / C and assembly | actual model result 8 → 12; actual separate physical ELF and UF2 bytes (family, block count, targets) | only SDK-linked candidate UF2 is flashable; offline BOOTSEL instructions and serial result |
| 2.1 | led-c (existing ID) / C + linked assembly comparison | actual GPIO mux, pad, latch, OE, modeled LED, disassembly | GPIO25 onboard LED on non-W Pico 2; linked original assembly pad/mux and SIO-only experiments |

ABI, counted loop and memory comparisons follow 1.4 in Module 1. Their Thumb counterparts remain linked and in the existing ARM outline; GPIO comparisons continue in Module 2. Module 0 is a real zero-indexed module in the canonical schema and navigation; other module numbers are unchanged.

## Boundaries and build architecture

- The ordinary RP2350 flash boot path starts in immutable on-chip ROM, selects/checks a bootable flash image, transfers control to its entry, and firmware performs runtime startup. ROM also supports other boot paths. The learner **never executes ROM, OTP, XIP flash, security checks or physical reset** in this model. The actual ELF loader loads SRAM segments and sets PC to the ELF entry. The first-lab model assembly is the entire image, not a bootloader.
- In 0.2 the harness deliberately leaves sp zero; the actual linked startup executes LUI to set the model stack before calling main. Other lessons retain the existing model-prepared stack. Hold detection uses the actual linked hold symbol, rather than guessing from instruction count or the old fixed address. First-step information and lowest observed stack pointer derive from machine execution; entry SRAM inspection derives from the loaded ELF before the first instruction. These observations are not physical startup measurements.
- Model link script and complete assembled source/object are inspectable/downloadable. The physical SDK runtime and its actual linker script remain separate; the physical adapter changes only the model entry/hold convention in 0.1 and rejects edits to that required scaffold instead of silently discarding user code. Code, constants, runtime data and BSS locations are read from the actual ELF tables; UF2 facts from actual 512-byte blocks. No packaged model ELF.
- No additional components for these seven beyond non-wireless Pico 2, USB data cable and an offline-capable host with preinstalled USB serial software. Save existing firmware/data first. Unplug USB, hold BOOTSEL as USB is connected, release once the RP2350 mass-storage volume mounts, copy the matching physical .uf2, wait for eject/reboot, and open the serial terminal. Transfer and execution are distinct evidence. A Pico 2 W uses a different LED connection and is not qualified. Physical-board tests remain **NOT TESTED**, final under #24.

Official references reviewed: [RP2350 datasheet](https://datasheets.raspberrypi.com/rp2350/rp2350-datasheet.pdf) (bootrom, memory map); [Pico 2 datasheet](https://datasheets.raspberrypi.com/pico/pico-2-datasheet.pdf) §5.1 (programming external flash using ROM USB mode); [Raspberry Pi C/C++ SDK guide](https://www.raspberrypi.com/documentation/microcontrollers/c_sdk.html) (BOOTSEL volume and GP25 vs wireless LED). Instructions needed for the course are local; online references are optional.

## Evidence and pending qualification

Pre-batch base `2bc02e5b260e35f80fa67c91309de852dfdf067c`: [exact main test/native/deploy CI](https://github.com/snowch/pico-embedded-lab/actions/runs/47025466245), [73-pair and 592-configuration browser evidence](https://github.com/snowch/pico-embedded-lab/actions/runs/47025466245/artifacts/15681072339), [native evidence](https://github.com/snowch/pico-embedded-lab/actions/runs/47025466245/artifacts/15681231479).

The proposed #42 curriculum expands the persistent source audit, native comparison, all-course cold offline starter/challenge matrix to 77 pairs (154 SDK-linked candidate builds), and responsive geometry matrix to 624 configurations including home. [New authored action/source ledger](evidence/challenge-source-audit-m42.json) records source hashes and real editable fragments, not observed board data. Exact-head CI/review and post-merge main deployment are required; the connected-board gate stays open.

## Optional sister-course preparation

Owner clarification #42: the homepage recommends (does not require) introductory RISC-V Assembly Lab modules. Module 0/1 links distinguish RV64 CPU concepts from the RP2350 RV32 model. The [live HTTP 200 and title verification](evidence/m42-sister-links.json) records the actual published lesson routes checked on 2026-12-03 UTC; obsolete stack-frames/calls-and-returns slugs were not used. No external resource is needed for navigation, explanation, execution or assessment after offline preparation.

## Beginner instructional refinement (#44)

See [the seven annotated starter guides and source audit](beginner-clarity.md). The executable starters and model/physical evidence boundaries are unchanged. The local code excerpts identify the editable or read-only origin and introduce each term before the corresponding prediction and action.

### Assembly source quality (#45)

See [the source-boundary and diagnostic audit](assembly-diagnostics.md) for correct final newline handling, exact assembled-source downloads and current source hashes. Original source semantics, model and hardware boundaries are unchanged; legitimate GNU linker diagnostics remain visible.

## Bounded clock/reset and link-image evidence (#66)

The existing beginner sequence is preserved. See [clock/reset](clock-reset.md)
for the later configuration lab. The section table now derives each initial
file-backed LMA by matching section VMA and file offset to the actual
PT_LOAD segment. NOBITS has no initial file image; display a dash rather
than inventing a flash address. The named `initialized` and `zeroed`
words show actual image metadata. Native objdump and native picotool
cross-check the actual physical .data mapping and UF2 load bytes, not
the execution of SDK startup or flash boot.
