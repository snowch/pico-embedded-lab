#!/usr/bin/env bash
# Rebuild GNU ARM binutils from the already pinned complete source distribution.
# Requires Emscripten 4.0.21, native build tools and the prepared sources.
set -euo pipefail
cd "$(dirname "$0")/.."
root="$PWD"; out="$(realpath -m "${1:-tools/arm-assets}")"
mkdir -p "$out"
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
tar -xf site/sources/binutils-2.46.0.tar.xz -C "$tmp"
mkdir "$tmp/build";cd "$tmp/build"
emconfigure ../binutils-2.46.0/configure --disable-doc --build=x86 --host=wasm32 --target=arm-none-eabi --disable-gdb --disable-gprof --disable-sim --disable-gold --disable-nls --disable-werror --without-zstd
emmake make -j"${JOBS:-5}" all-gas all-ld all-binutils CFLAGS="-DHAVE_PSIGNAL=1 -DELIDE_CODE -D__GNU_LIBRARY__ -O2 -Wno-unused-but-set-global" LDFLAGS="-sMODULARIZE=1 -sFORCE_FILESYSTEM=1 -sEXPORTED_RUNTIME_METHODS=FS,callMain -sALLOW_MEMORY_GROWTH=1 -sINVOKE_RUN=0"
for path in gas/as-new ld/ld-new binutils/objdump;do name="${path##*/}";cp "$path" "$out/$name.cjs";cp "$path.wasm" "$out/";done
