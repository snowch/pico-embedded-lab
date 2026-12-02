#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ref=8e2877d5c5b91df478caf90541fe6faf018663e1
src="${1:-.toolchain}"
if [ ! -d "$src/.git" ]; then
  git init "$src"
  git -C "$src" remote add origin https://github.com/snowch/riscv-assembly-lab.git
  git -C "$src" fetch --depth=1 origin "$ref"
  git -C "$src" checkout --detach FETCH_HEAD
fi
test "$(git -C "$src" rev-parse HEAD)" = "$ref"
mkdir -p site/vendor/binutils site/sources
cp "$src"/site/vendor/binutils/{as-new.wasm,ld-new.wasm,riscv64-linux-gnu-as.js,riscv64-linux-gnu-ld.js,COPYING3,LICENSE-riscv-online-asm} site/vendor/binutils/
cp "$src"/site/sources/{binutils-2.46.0.tar.xz,build-binutils.sh} site/sources/
sha256sum --check tools/toolchain.sha256
