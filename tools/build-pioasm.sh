#!/usr/bin/env bash
# Rebuild actual SDK pioasm with Emscripten 4.0.21.
set -euo pipefail
cd "$(dirname "$0")/.."
sdk=.reference-sdk
out="$(realpath -m "${1:-tools/pioasm-assets}")"
test "$(git -C "$sdk" rev-parse HEAD)" = 079c6f39023649b154152db30f1d781e884879bc
mkdir -p "$out"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
git -C "$sdk" archive HEAD tools/pioasm | tar -x -C "$tmp"
cd "$tmp/tools/pioasm"
sed 's/${PIOASM_VERSION_STRING}/2.3.1/g' version.h.in > version.h
em++ -std=c++17 -O2 -I. -Igen main.cpp pio_assembler.cpp pio_disassembler.cpp gen/lexer.cpp gen/parser.cpp \
  c_sdk_output.cpp python_output.cpp hex_output.cpp json_output.cpp ada_output.cpp go_output.cpp \
  -sMODULARIZE=1 -sEXPORT_ES6=1 -sEXPORT_NAME=createPioasm -sFORCE_FILESYSTEM=1 \
  -sALLOW_MEMORY_GROWTH=1 -sMAXIMUM_MEMORY=64MB -sEXPORTED_RUNTIME_METHODS='["FS","callMain"]' \
  -sINVOKE_RUN=0 -sEXIT_RUNTIME=0 -o "$out/pioasm.mjs"
