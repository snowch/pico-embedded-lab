# M4: real freestanding RV32 C, C/assembly ABI and expanded ISA

Refs #5 / epic #1. This is a model-target C compiler profile, distinct from
the SDK physical assembly builder. The original M4 model-only implementation did not produce physical C firmware. The current course has a separate SDK-linked physical candidate path; see [boot and startup](boot-and-startup.md) and [release qualification](release-qualification.md).

## Reproducible toolchain

- TinyCC 0.9.27 RV32 fork, pinned [de6f179](https://github.com/sellicott/tcc-riscv32/tree/de6f179e17d804541d6984bb9f3237c7ec9a6b78).
- Emscripten SDK 4.0.21, emsdk commit b2436aafa7351ee1b581f15841f1b45ed716a279.
- Generated WebAssembly (~415 KiB) plus ESM wrapper checked in with exact
  fingerprints. `npm run prepare:compiler` copies these, corresponding
  source archive, patch, build script and LGPL notices into the static site.
  No runtime server or cross-origin isolation; 64 MiB WASM maximum memory.
- To independently rebuild, install the pinned emsdk version and activate it,
  then run `bash tools/build-rv32-compiler.sh .rv32-tcc /tmp/compiler-rebuild`
  after preparation; compare hashes against the embedded assets.
- GNU WASM assembler, linker, objdump are reused; source generates actual
  relocatable RISC-V ELF32, linked ELF32 and disassembly. The editor exposes
  the actual entry stub and real byte-level memset/memcpy support routines.

The fork initially emitted stores through s0 (destroying the frame pointer)
and treated sign-extended high MMIO addresses as 64-bit constants, generating
incorrect machine code. The local source patch uses reserved t0 scratch for
absolute stores, rounds the LUI high part, materializes RV32 addresses, uses
unsigned byte/halfword loads for unsigned types and corrects materialized
signed/unsigned comparison predicates. Regression tests exercise actual
compiled instructions including high addresses, rounded addresses, unsigned
loads and comparison equality. Independent GCC runs the same source and
challenge cases through the model, with expected observations, not byte
identity. This is a narrow integer/freestanding profile, not ISO C
conformance; unsupported compiler generation (floating point, long long
calling/return, libc, SDK headers) must not be advertised as qualified.

## ISA and entry profile

The reference RV32I model remains unchanged. The Hazard3 model accepts soft
float ELF32 with EF_RISCV_RVC in the extended profile, enabling real
instruction fetch at halfword-aligned addresses. The CPU adapter qualifies
the selected RV32M, word RV32A and base integer RV32C encodings alongside
RV32I; 8 M, 10 A and one upstream C self-checking test programs pass.
Atomics are restricted to aligned SRAM, with conservative reservation
invalidation, **one executing hart**. Unsupported compressed extensions,
floating-point, interrupts, machine-mode CSR/privilege and real boot remain
outside coverage. No multi-hart memory-ordering claim.

## Canonical authoring and initial content

The course renderer uses a single canonical lesson dataset grouped in
module order; each full source, optional assembly companion, measurable
outcome, experiment and expected changed-machine observation live in
`site/course/lessons/`. Lesson checks read actual registers and peripheral
state after main has returned to the entry hold loop, not student source
strings. Drafts persist locally, downloads invalidate on edits, compiled
object/ELF and real disassembly are available. Initial ten C/assembly labs
cover source to silicon, digital I/O, and time/events.

`npm test` compiles and executes every starter and challenge with the actual
WASM compiler. `node tools/check-native-course.mjs` independently compiles
every case with native Pico GCC, links the same visible entry stub and
executes the model. These are software-only qualification; they do not
establish physical runtime behavior. Physical C/SDK profile, architectural
trap and interrupt coverage, other peripherals and later course modules are
separate work.
