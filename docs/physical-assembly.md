# Matched assembly physical candidates (#24)

## Scope and targets

Nine new candidate profiles: five canonical ARM comparisons (integer, loop, call/ABI, GPIO25, SRAM word), and the four additional root RV32 assembly experiments (SIO-only LED, pad/mux, button, timer polling). The original 51 RV32 canonical profiles remain. This is a **software/firmware artifact** milestone, not observed execution: 56 of 67 canonical candidates now exist, plus four additional assembly experiment candidates. Zero connected-board passes.

| Profile | Physical adaptation and expected observation |
|---|---|
| RV32 SIO-only LED | SDK clocks/startup plus gpio_init(25) supplies the previously assumed mux/pads. Same edited SIO instructions; LED on or off with clear instruction. |
| RV32 GPIO | SDK startup, then exact edited reset/mux/pad/SIO sequence. Default LED on, isolation edit prevents drive. |
| RV32 GPIO3 button | Same actual polling loop and target-specific startup; physical 3.3 V switch controls actual GPIO3. Wiring and resistor values in the hardware section, checked against Pico 2 pinout. |
| RV32 timer | The raw hardware timer counts microseconds, not instructions. Explicitly multiply the single edited delay constant by 10,000 in the generated source, so 64/128 give nominal 640/1,280 ms intervals visible on an onboard LED. The physical loop/write overhead and oscillator remain unmeasured. |
| ARM add/loop/call/memory | Actual edited Thumb body, SDK boot and stack, terminal model hold converted to ABI-safe return, capture the actual r0 value and repeatedly report in hex over USB serial. |
| ARM GPIO25 | Actual edited GPIO register configuration and set/clear; observe the onboard LED, with the same SDK return/result reporter. |

These are non-W Raspberry Pi Pico 2, RP2350 RISC-V or ARM Secure images. **Do not flash model-entry ELFs.** Use the separate *Build physical candidate UF2* control, save existing firmware, transfer candidate via BOOTSEL on an offline-capable host, and inspect actual LED/USB serial output. The ARM adapter requires the canonical main and hold: b hold boundaries; user edits to the instruction body are preserved. The timer adapter requires one decimal li t4, delay instruction and validates its range. Invalid source/entry is rejected, not silently synthesized. Source export includes the adapter and actual resulting firmware source, object, ELF, UF2 and a native CMake template.

## Native ARM SDK runtime provenance

- Pico SDK 2.3.1 079c6f39023649b154152db30f1d781e884879bc, TinyUSB 86ad6e56c1700e85f1c5678607a762cfe3aa2f47.
- Native xPack GNU ARM Embedded GCC 14.2.1-1.1 (newlib 4.4.0), official release checksum ed8c7d207a85d00da22b90cf80ab3b0b2c7600509afadf6b7149644e9d4790a6; CI only. Learner never downloads the native compiler.
- Native SDK source reference tools/arm-sdk-reference/ builds rp2350-arm-s, USB stdio, actual boot stage 2 / image definition. Build with:
    cmake -S tools/arm-sdk-reference -B build-arm -DPICO_SDK_PATH="$PWD/.reference-sdk" -DPICO_TOOLCHAIN_PATH=/path/to/arm-gcc -Dpicotool_DIR=/path/to/picotool -DCMAKE_BUILD_TYPE=Release
    cmake --build build-arm
    python3 tools/prepare-arm-sdk-runtime.py build-arm tools/arm-runtime-assets

  The derivative retains the actual reference SDK binary-info name and build date. Exact checked-in asset digests in tools/arm-runtime.sha256; source/licences and regeneration inputs also shipped in the offline release.
- Browser GNU ARM WASM binutils already pinned under M7, actual assembler/linker/disassembler. Reuse the pinned sister-course UF2 converter with an explicit patch applied **after** verifying the original upstream hash: family 0xe48bff59 (RP2350 ARM Secure), EM_ARM, EABI5 Thumb entry; default RISC-V family stays 0xe48bff5a. Validate flash segment bounds and entry separate from model ELF. E10 absolute block retained.

## Qualification

The script tools/check-native-assembly-profiles.mjs independently assembles and links the generated physical source with native Pico SDK builds for all 18 starter/edited cases, verifies real image metadata (RP2350, architecture, pico2, SDK 2.3.1, USB stdio), actual ARM Thumb entry 0x1000014d or RV32 entry 0x10000034, actual disassembly and SDK wrapper calls, changed source yields changed firmware, and official picotool produces a byte-identical UF2 from the *same browser ELF*. Native and browser linked ELF bytes may differ. No device was used. The CI evidence artifact retains per-case hashes, full generated sources, metadata, section descriptions and real disassembly. Node tests exercise actual WASM builds and family/bounds checks. Chromium matrix tests offline fresh starter/edited builds for the five ARM and four baseline profiles, verifying distinct actual candidate bytes and image families; representative builds execute mobile and desktop viewport/theme tests.

Remaining work under #24: eleven RV32 canonical hardware profiles (IRQ, UART, I2C, SPI, multicore, integrated station). #16/#17/#24 still open until physical setups and actual connected board evidence are complete.
