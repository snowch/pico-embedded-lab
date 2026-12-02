#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
native=$(realpath "${PICO_NATIVE_TOOLS:-.native-tools}")
out=$(realpath -m "${1:-firmware-evidence}")
mkdir -p "$out"
picotool="$native/picotool/picotool"
objdump="$native/bin/riscv32-pico-elf-objdump"
readelf="$native/bin/riscv32-pico-elf-readelf"
"$native/bin/riscv32-pico-elf-gcc" --version | head -1
"$picotool" version
node tools/export-firmware-fixture.mjs "$out"
cmake -S site/firmware -B "$out/native-build" -DPICO_SDK_PATH="$PWD/.reference-sdk"   -DPICO_TOOLCHAIN_PATH="$native" -Dpicotool_DIR="$native/picotool" -DCMAKE_BUILD_TYPE=Release
cmake --build "$out/native-build" -j 4
cp "$out/native-build/pico_embedded_demo.elf" "$out/native.elf"
cp "$out/native-build/pico_embedded_demo.uf2" "$out/native.uf2"
# Compare the browser packager against the independent official packager for
# the identical ELF, including the RP2350-E10 absolute block and zero padding.
"$picotool" uf2 convert "$out/browser.elf" "$out/picotool.uf2" --family 0xe48bff5a --platform rp2350 --abs-block
cmp "$out/browser.uf2" "$out/picotool.uf2"
for origin in browser native; do
  "$picotool" info -a "$out/$origin.uf2" > "$out/$origin-metadata.txt"
  "$readelf" -h -l -S "$out/$origin.elf" > "$out/$origin-sections.txt"
  "$objdump" --disassemble=main "$out/$origin.elf" > "$out/$origin-main.txt"
  grep -q "family ID 'rp2350-riscv'" "$out/$origin-metadata.txt"
  grep -q 'target chip: *RP2350' "$out/$origin-metadata.txt"
  grep -q 'image type: *RISC-V' "$out/$origin-metadata.txt"
  grep -q 'pico_board: *pico2' "$out/$origin-metadata.txt"
  grep -q 'sdk version: *2.3.1' "$out/$origin-metadata.txt"
  grep -q 'USB stdin / stdout' "$out/$origin-metadata.txt"
  grep -q 'EP 0x10000036, SP 0x20082000' "$out/$origin-metadata.txt"
  grep -q 'Entry point address: *0x10000034' "$out/$origin-sections.txt"
  grep -q '0x20000000 0x1000' "$out/$origin-sections.txt"
  for sym in gpio_init stdio_init_all stdio_put_string sleep_ms; do grep -q "<$sym>" "$out/$origin-main.txt"; done
  grep -q 'sw.*56(t0)' "$out/$origin-main.txt"
  grep -q 'sw.*40(t0)' "$out/$origin-main.txt"
  grep -q 'li.*a0,500' "$out/$origin-main.txt"
done
(cd "$out" && sha256sum browser.elf browser.uf2 browser.o picotool.uf2 native.elf native.uf2 > SHA256SUMS)
echo 'PASS: exact browser UF2 matches picotool for the same ELF; independent native image has matching target/startup metadata and observed main instructions (not byte-identical).'
echo 'Physical Pico 2 execution: NOT TESTED.'
