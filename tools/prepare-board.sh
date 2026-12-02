#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ref=b0d4cd4494bf80ee5497934113276da66e73f954
src=.rp2350js
if [ ! -d "$src/.git" ]; then
  git init "$src"
  git -C "$src" remote add origin https://github.com/c1570/rp2350js.git
  git -C "$src" fetch --depth=1 origin "$ref"
  git -C "$src" checkout --detach FETCH_HEAD
fi
test "$(git -C "$src" rev-parse HEAD)" = "$ref"
mkdir -p site/vendor/rp2350js
# Build from a disposable archive of exactly the pinned commit. Local compatibility
# patches fix RV32UI SLTIU sign extension and explicit pending PC transfers (#14).
build=$(mktemp -d)
trap 'rm -rf "$build"' EXIT
git -C "$src" archive HEAD src | tar -x -C "$build"
(cd "$build" && patch -p1 < "$OLDPWD/tools/patches/rp2350js-sltiu.patch" && patch -p1 < "$OLDPWD/tools/patches/rp2350js-zero-transfer.patch")
# CPU-only entrypoint avoids upstream boot ROM binaries, Node CLI, and unqualified peripherals.
(cd "$build" && "$OLDPWD/node_modules/.bin/esbuild" src/riscv/cpu.ts --bundle --platform=browser --format=esm --target=es2022 --outfile="$OLDPWD/site/vendor/rp2350js/cpu.mjs")
cp "$src/LICENSE" site/vendor/rp2350js/LICENSE
sha256sum --check tools/board.sha256
