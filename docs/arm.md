# ARM Cortex-M33 comparison profile

The separate ARM route links an actual little-endian EABI5 Thumb ELF32, using GNU binutils 2.46.0 compiled to WASM with Emscripten 4.0.21. No remote compiling occurs. The MIT Cortex-M33 core is bundled independently from the already pinned rp2350js revision. It runs one architecture at a time and uses the same selected RP2350 register bus as RV32. The loader checks architecture, Thumb entry bit, soft-float flags, SRAM ranges, load-segment bounds and alignment.

Five runnable comparisons and their edits check integer arithmetic, condition flags/loops, BL and stack return, literal/word SRAM accesses, MOVW/MOVT and actual reset/mux/pad/SIO writes. The explicit encoding-class allowlist rejects other system instructions (including SVC), IT blocks, exception and floating-point encodings. Only the tested cases are qualified; allowed encodings beyond those cases are not a comprehensive ISA conformance result.

The program-entry harness supplies an initial stack pointer, not a full vector table, boot ROM, flash or SDK startup. NVIC, TrustZone, floating point, ARM interrupts and physical hardware are not qualified. No timing or power comparison is implied by instruction counts.

An independent native toolchain (GNU ARM binutils 2.44, checksum-pinned Debian x86_64 package) assembles and links every starter and edited challenge for ten comparison runs. Those ELF files are then executed in the same functional board model. This is a native assembly cross-check, not an independently implemented CPU or physical board test.

## Separate ARM Secure physical candidate

All five comparisons now have an explicitly separate ARM Secure Pico 2 candidate profile using native SDK runtime assets and the same browser WASM assembler/linker/objdump. The virtual ELF and emulator remain unchanged, including their stated limitations. The physical generated source preserves the editable instructions, changes only the terminal model hold to an ABI-safe return and wraps it with SDK USB serial result reporting. See [physical assembly evidence](physical-assembly.md). The candidate image metadata is verified with native tools; a connected Pico 2 has not been tested.
