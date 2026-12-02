#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
sdk=.reference-sdk
test "$(git -C "$sdk" rev-parse HEAD)" = 079c6f39023649b154152db30f1d781e884879bc
mkdir -p site/vendor/pioasm site/sources
cp tools/pioasm-assets/pioasm.{mjs,wasm} site/vendor/pioasm/
cp "$sdk/LICENSE.TXT" site/vendor/pioasm/LICENSE
git -C "$sdk" archive HEAD tools/pioasm LICENSE.TXT | gzip -n > site/sources/pioasm-source.tar.gz
cp tools/build-pioasm.sh site/sources/
sha256sum --check tools/pioasm.sha256
