#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ref=de6f179e17d804541d6984bb9f3237c7ec9a6b78
src=.rv32-tcc
if [ ! -d "$src/.git" ]; then
  git init "$src"
  git -C "$src" remote add origin https://github.com/sellicott/tcc-riscv32.git
  git -C "$src" fetch --depth=1 origin "$ref"
  git -C "$src" checkout --detach FETCH_HEAD
fi
test "$(git -C "$src" rev-parse HEAD)" = "$ref"
mkdir -p site/vendor/compiler site/sources
cp tools/compiler-assets/tcc-rv32.{mjs,wasm} site/vendor/compiler/
cp "$src/COPYING" site/vendor/compiler/COPYING
git -C "$src" archive HEAD | gzip -n > site/sources/tcc-rv32-source.tar.gz
cp tools/build-rv32-compiler.sh site/sources/
cp tools/patches/tcc-rv32-correctness.patch site/sources/
sha256sum --check tools/compiler.sha256
