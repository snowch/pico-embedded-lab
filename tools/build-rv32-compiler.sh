#!/usr/bin/env bash
# Requires Emscripten SDK 4.0.21 (emsdk tag commit b2436aa); see docs.
set -euo pipefail
cd "$(dirname "$0")/.."
src="${1:-.rv32-tcc}"
out="$(realpath -m "${2:-tools/compiler-assets}")"
ref=de6f179e17d804541d6984bb9f3237c7ec9a6b78
test "$(git -C "$src" rev-parse HEAD)" = "$ref"
emcc --version | head -1
mkdir -p "$out"
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
git -C "$src" archive HEAD | tar -x -C "$temp"
patch -d "$temp" -p1 < tools/patches/tcc-rv32-correctness.patch
cd "$temp"
cat > config.h <<'CONFIG'
#ifndef CONFIG_TCCDIR
#define CONFIG_TCCDIR "/include"
#endif
#define CONFIG_TCC_PREDEFS 1
#define TCC_VERSION "0.9.27"
CONFIG
cc -DC2STR conftest.c -o c2str
./c2str include/tccdefs.h tccdefs_.h
emcc tcc.c -O2 -fno-strict-aliasing -DTCC_TARGET_RISCV32 -DTCC_RISCV_ilp32 \
  -DCONFIG_TCC_STATIC -DCONFIG_TCC_SEMLOCK=0 \
  -sMODULARIZE=1 -sEXPORT_ES6=1 -sEXPORT_NAME=createTcc -sFORCE_FILESYSTEM=1 \
  -sALLOW_MEMORY_GROWTH=1 -sMAXIMUM_MEMORY=64MB \
  -sEXPORTED_RUNTIME_METHODS='["FS","callMain"]' -sINVOKE_RUN=0 -sEXIT_RUNTIME=0 \
  -o "$out/tcc-rv32.mjs"
