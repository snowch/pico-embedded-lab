#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ref=8e2877d5c5b91df478caf90541fe6faf018663e1
src=.toolchain
test "$(git -C "$src" rev-parse HEAD)" = "$ref"
mkdir -p site/vendor/pico2 site/vendor/binutils
cp "$src"/site/pico2/{runtime.o,runtime.ld,uf2.js,THIRD-PARTY-NOTICES.txt,CMakeLists.txt,trip.S} site/vendor/pico2/
cp "$src"/site/build.js site/vendor/pico2/build.js
cp "$src"/site/LICENSE site/vendor/pico2/LICENSE
cp "$src"/tools/prepare-pico2-runtime.py site/vendor/pico2/
cp "$src"/site/vendor/binutils/{objdump.wasm,riscv64-linux-gnu-objdump.js} site/vendor/binutils/
sha256sum --check tools/firmware.sha256
# Verify reused source first, then apply the explicit reviewed ARM family extension.
(cd site/vendor/pico2 && patch -p1 < ../../../tools/patches/pico2-uf2-arm.patch)
sha256sum --check tools/firmware-arm-patch.sha256
mkdir -p site/vendor/pico2-extended
cp tools/rv32-extended-runtime-assets/* site/vendor/pico2-extended/
cp tools/rv32-sdk-extended/{CMakeLists.txt,program.S} tools/prepare-rv32-extended-runtime.py site/vendor/pico2-extended/
sha256sum --check tools/rv32-extended-runtime.sha256
