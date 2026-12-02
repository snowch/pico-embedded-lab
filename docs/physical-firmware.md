# M3 physical-target build pipeline (software qualification only)

Refs #4 / epic #1. The physical firmware pipeline is separate from the program-entry virtual board. No physical Pico 2 has been connected, flashed or observed during this qualification. Do not mark hardware execution or mobile USB transfer as passed.

## Browser pipeline and provenance

The physical builder is at `site/firmware/`. It assembles editable RV32IMAC/ILP32 source in the same pinned GNU WASM assembler, links the same sister-course SDK runtime object and linker script with GNU WASM ld, converts ELF physical load addresses to UF2 with the sister-course packager, and runs actual GNU WASM objdump for sections and `main`. The user can download the exact built source, object, ELF, candidate UF2 and native CMake project. No server compile service and no browser simulation of the physical result. Edits revoke stale download URLs, and workers terminate on completion, failure, cancel or timeout.

Pinned source: [RISC-V Assembly Lab 8e2877d5](https://github.com/snowch/riscv-assembly-lab/tree/8e2877d5c5b91df478caf90541fe6faf018663e1), [SDK 2.3.1 079c6f39](https://github.com/raspberrypi/pico-sdk/tree/079c6f39023649b154152db30f1d781e884879bc), TinyUSB 86ad6e56c1700e85f1c5678607a762cfe3aa2f47, [official SDK tools v2.3.1-0](https://github.com/raspberrypi/pico-sdk-tools/releases/tag/v2.3.1-0). Source, licence notice, original runtime reference program and regeneration script are retained in the prepared site with exact SHA-256 checks. GNU sources are already provided in the site. The runtime is a prebuilt relocatable containing SDK binary-info metadata: the browser ELF still advertises original `trip_computer` name and original runtime build date; this is explicitly disclosed in the UI. It is not evidence the browser already ran the firmware.

## Reproduce independent software checks

```sh
npm run prepare:tools
npm run prepare:reference
npm ci
npm run prepare:board
npm run prepare:firmware
npm test
npm run test:browser  # after installing Chromium using pinned Playwright
# Linux x86_64 only; download and verify pinned native tools, TinyUSB
bash tools/prepare-native-tools.sh
bash tools/check-native-firmware.sh
```

CMake, make, gcc host tools, git and curl are needed for the native comparison; these are not required on the learner device. The CI native-firmware job retains ELF/UF2/object, actual section/disassembly output, metadata and SHA256SUMS, with the browser tests capturing artifact-download interaction. The native script can use an already installed identical toolchain with `PICO_NATIVE_TOOLS=/path`.

### Observed 2026-12-02 — same starter source, independent SDK build

Actual local native compile: Raspberry Pi RISC-V GCC 16.1.0 (g40a0c160a), picotool v2.3.1, CMake 3.31.6, SDK 2.3.1 with TinyUSB, Release. Actual browser-style WASM build used the same GNU assembler/linker and objdump factories as the worker; Chromium separately exercised the actual worker and downloads. Node tests independently parse UF2 headers, verify each flash page payload against the ELF load segments and confirm padding.

| Observation | Browser SDK-linked artifact | Independent native SDK artifact |
|---|---|---|
| ELF format / flags | ELF32 little-endian RISC-V, EXEC, RVC/soft float | same |
| ELF entry | 0x10000034 | 0x10000034 |
| image metadata architecture/board | RP2350/RISC-V, pico2, SDK 2.3.1, USB stdin/stdout | same |
| image definition entry / SP | 0x10000036 / 0x20082000 | same |
| executable load VMA/LMA | 0x10000000 / 0x10000000 | same |
| initialized data VMA/LMA | 0x20000000 / 0x10006db0 | 0x20000000 / 0x10004b50 |
| binary range | 0x10000000–0x10008004 | 0x10000000–0x10005d8c |
| `main` instructions | actual calls to stdio_init_all/gpio_init/stdio_put_string/sleep_ms; stores at SIO OE_SET (56), OUT_XOR (40); delay 500 | same operations; different relaxed call encodings/addresses |
| metadata name and date | trip_computer, Nov 26 2026 (inherited from pinned runtime) | pico_embedded_demo, Dec 2 2026 |
| UF2 family and E10 block | RP2350-RISC-V 0xe48bff5a plus absolute 0xe48bff57 block | same |

The native linker performs different relaxation/section garbage collection and the prebuilt relocatable contains different metadata. Thus the two independently linked images are **not** byte-identical. This is a structural and code-operation comparison, not proof of equivalent runtime behavior.

**Independent exact packaging match:** picotool converted the browser ELF using `uf2 convert --family 0xe48bff5a --platform rp2350 --abs-block`. The produced UF2 was byte-for-byte identical to the browser packager output, including padding and absolute errata block. SHA-256 of each: `96a9669c88be58ce8794acb0ead565ef60c4f43784050ba099fe251b36b5be95`. Browser ELF SHA-256: `e7516bd1b96b5a5d8a5a476a1bd755626ca077c631e72196dcda9194ce3efc5f`.

Mobile Chromium viewport tests actually download and inspect the UF2, ELF, object and source; edited source produces changed ELF and UF2/real disassembly; malformed programs fail. Browser-size emulation is not an iOS or Android hardware claim.

## Separate physical acceptance record (pending)

Use the **non-wireless Pico 2** and a Micro USB data cable; save existing firmware before voluntarily overwriting it via BOOTSEL. For physical validation, start with the unmodified candidate and its corresponding native build, check actual GPIO25 LED transitions and USB serial output, and measure elapsed time with an independent stopwatch or instrument. The 500 ms sleep is nominal; USB I/O and scheduling add overhead. A successful file copy is not sufficient evidence of execution.

Record for each test:
- board revision and marking, chip target/architecture, host/OS and cable;
- exact commit, program source SHA, ELF/UF2 SHA, SDK/compiler/picotool versions;
- firmware image provenance (browser or native), BOOTSEL transfer result;
- actual LED state/time and serial transcript, including after reset;
- edited-source variant (e.g. 250 ms and distinct message) and exact observation;
- pass/fail against expected behavior, limitations, and reviewer/date.

Status: **NOT TESTED** for physical board, Android/iOS USB transfer, serial terminal behavior and hardware execution. M3 remains open for these checks and independent exact-head review. Later C/ARM/PIO builds must have separate qualified profiles; never package a virtual ELF as board firmware.
