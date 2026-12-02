# Toolchain provenance

GNU binutils 2.46.0.20260210, compiled to WebAssembly, is reused from [RISC-V Assembly Lab, pinned revision](https://github.com/snowch/riscv-assembly-lab/tree/8e2877d5c5b91df478caf90541fe6faf018663e1), originally from [riscv-online-asm](https://github.com/racerxdl/riscv-online-asm/tree/0bc309eb8da8c2573e8f122067c52b815f13090c).

- [GPL-3.0-or-later licence](vendor/binutils/COPYING3).
- [MIT wrapper notice](vendor/binutils/LICENSE-riscv-online-asm).
- [Complete corresponding GNU source](sources/binutils-2.46.0.tar.xz).
- [Upstream build script](sources/build-binutils.sh).

The lab's model supports only its explicitly documented RV32I/SIO subset and does not claim complete RP2350 emulation.

The separately selectable program-entry board profile reuses the pinned
Hazard3 CPU source from [rp2350js b0d4cd44](https://github.com/c1570/rp2350js/tree/b0d4cd4494bf80ee5497934113276da66e73f954).
[MIT license](vendor/rp2350js/LICENSE). Only the CPU entrypoint and its
dependencies are bundled; boot ROM, server, CLI, and upstream chip/peripheral
implementations are not included. Build with `npm run prepare:board`.
The first local source patch (`tools/patches/rp2350js-sltiu.patch`) corrects SLTIU
negative-immediate sign extension, identified by upstream RV32UI test 8.
A second reproducible patch (`tools/patches/rp2350js-zero-transfer.patch`)
separates pending control transfers from their numeric destination; PC zero
is a valid target, not a fallthrough sentinel (#14).

The separate physical-target firmware builder reuses the sister lab's
`build.js`, `uf2.js`, Pico SDK 2.3.1 runtime object and linker script, and
GNU objdump from the same pinned revision.
[Integration licence](vendor/pico2/LICENSE) ·
[SDK/runtime third-party notices and source references](vendor/pico2/THIRD-PARTY-NOTICES.txt) ·
[Runtime regeneration script](vendor/pico2/prepare-pico2-runtime.py) ·
[Native reference project](vendor/pico2/CMakeLists.txt) /
[source](vendor/pico2/trip.S).

Freestanding RV32 C labs use [TinyCC RV32 port de6f179](https://github.com/sellicott/tcc-riscv32/tree/de6f179e17d804541d6984bb9f3237c7ec9a6b78),
built to WebAssembly with Emscripten 4.0.21. [LGPL licence](vendor/compiler/COPYING),
[corresponding upstream source archive](sources/tcc-rv32-source.tar.gz),
[local correctness patch](sources/tcc-rv32-correctness.patch),
[rebuild script](sources/build-rv32-compiler.sh). This is a distinct RV32
compiler, not the sister course's RV64 TinyCC. It is qualified for the
tested freestanding integer cases only; no floating point, full libc,
SDK C, or physical equivalence claim.

PIO labs use the genuine [Pico SDK 2.3.1 pioasm](https://github.com/raspberrypi/pico-sdk/tree/079c6f39023649b154152db30f1d781e884879bc/tools/pioasm)
built with Emscripten 4.0.21. [BSD licence](vendor/pioasm/LICENSE),
[pinned source archive](sources/pioasm-source.tar.gz), [rebuild script](sources/build-pioasm.sh).
The PIO assembler JSON yields actual instruction words and wrap metadata; the
model executes only its listed PIO0 state machine 0 subset.

ARM comparisons use GNU binutils from the same complete binutils 2.46.0
source distribution, rebuilt with Emscripten 4.0.21 targeting arm-none-eabi.
[GPL licence](vendor/arm/COPYING3), [corresponding source](sources/binutils-2.46.0.tar.xz),
[rebuild script](sources/build-arm-binutils.sh). The separate Cortex-M33 CPU
entrypoint is bundled from the same pinned MIT-licensed rp2350js revision;
the course explicitly gates Thumb encoding classes and does not emulate ARM reset.

The separate ARM Secure physical candidates use Pico SDK 2.3.1 and TinyUSB
at the same pinned revisions as the RV32 runtime, derived from a native SDK
reference build with xPack GNU ARM GCC 14.2.1-1.1 (newlib 4.4.0).
[Runtime source, licences and provenance](vendor/arm-sdk/THIRD-PARTY-NOTICES.txt),
[native CMake reference](vendor/arm-sdk/CMakeLists.txt) and
[runtime derivation](vendor/arm-sdk/prepare-arm-sdk-runtime.py). The reused
sister-course UF2 packager is extended by the checked source patch
tools/patches/pico2-uf2-arm.patch for ARM Secure family ID and EABI5 Thumb
entry validation; RISC-V remains the default. Both targets are independently
compared to official picotool; none is claimed to have executed on a board.

The extended RV32 physical candidate runtime uses the same native Pico SDK
2.3.1, pinned TinyUSB and RISC-V toolchain as the original runtime; it
additionally links genuine SDK I2C, SPI and multicore libraries.
[Notices](vendor/pico2-extended/THIRD-PARTY-NOTICES.txt),
[native CMake reference](vendor/pico2-extended/CMakeLists.txt) and
[runtime derivation](vendor/pico2-extended/prepare-rv32-extended-runtime.py).
The serial candidates use real peripheral transfers, not virtual input replay;
connected-board execution remains unverified.

## Shared course interface

The shared header controls, official Material Symbols Rounded SVG geometry,
IBM Plex Sans/Mono WOFF2 files and CodeMirror bundle are reused from
[RISC-V Assembly Lab at `4a3161f8298bdfd2c11708f66b206f404c7e2923`](https://github.com/snowch/riscv-assembly-lab/tree/4a3161f8298bdfd2c11708f66b206f404c7e2923).
See [font notices](fonts/README.txt), [icon and header licence](shared/header-controls.LICENSE.txt),
[CodeMirror bundle licences](shared/editor/LICENSES.txt) and the sibling
repository's pinned lockfile and `npm run build:editor` instructions.
No third-party network or RV64 runtime is included; all assets are part of
the verified offline release. See the
[canonical shared course design guide](https://github.com/snowch/cuda-python-lab/blob/main/docs/course-design-guide.md).
