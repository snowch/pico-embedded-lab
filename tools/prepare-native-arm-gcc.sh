#!/usr/bin/env bash
# Native comparator only; the learner uses pinned ARM binutils WASM offline.
set -euo pipefail
cd "$(dirname "$0")/.."
dir="${1:-.native-tools/arm-gcc}"
mkdir -p "$dir"
pkg=xpack-arm-none-eabi-gcc-14.2.1-1.1-linux-x64.tar.gz
base=https://github.com/xpack-dev-tools/arm-none-eabi-gcc-xpack/releases/download/v14.2.1-1.1
if [ ! -f "$dir/$pkg" ]; then curl -fL --retry 2 "$base/$pkg" -o "$dir/$pkg"; fi
echo "ed8c7d207a85d00da22b90cf80ab3b0b2c7600509afadf6b7149644e9d4790a6  $dir/$pkg" | sha256sum -c -
tar -xf "$dir/$pkg" -C "$dir" --strip-components=1
"$dir/bin/arm-none-eabi-gcc" --version | head -1
