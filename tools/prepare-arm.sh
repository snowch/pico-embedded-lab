#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
test "$(git -C .rp2350js rev-parse HEAD)" = b0d4cd4494bf80ee5497934113276da66e73f954
mkdir -p site/vendor/arm site/vendor/rp2350js site/sources
for n in as-new ld-new objdump;do cp "tools/arm-assets/$n.cjs" "site/vendor/arm/$n.js";cp "tools/arm-assets/$n.wasm" site/vendor/arm/;done
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
git -C .rp2350js archive HEAD src | tar -x -C "$tmp"
(cd "$tmp" && "$OLDPWD/node_modules/.bin/esbuild" src/cortex-m33/core.ts --bundle --platform=browser --format=esm --target=es2022 --outfile="$OLDPWD/site/vendor/rp2350js/arm.mjs")
cp site/vendor/binutils/COPYING3 site/vendor/arm/COPYING3
cp tools/build-arm-binutils.sh site/sources/
sha256sum --check tools/arm.sha256
mkdir -p site/vendor/arm-sdk
cp -a tools/arm-runtime-assets/. site/vendor/arm-sdk/
cp tools/arm-sdk-reference/{CMakeLists.txt,program.S} tools/prepare-arm-sdk-runtime.py site/vendor/arm-sdk/
sha256sum --check tools/arm-runtime.sha256
