#!/usr/bin/env bash
# Linux x86_64 CI-only native comparator; the learner browser does not use it.
set -euo pipefail
cd "$(dirname "$0")/.."
dir="${1:-.native-tools}"
mkdir -p "$dir"
base=https://github.com/raspberrypi/pico-sdk-tools/releases/download/v2.3.1-0
fetch(){
  local name=$1 digest=$2
  if [ ! -f "$dir/$name" ]; then curl -fL --retry 2 "$base/$name" -o "$dir/$name"; fi
  echo "$digest  $dir/$name" | sha256sum -c -
  tar -xf "$dir/$name" -C "$dir"
}
fetch picotool-2.3.1-x86_64-lin.tar.gz 878a1a1e7d8336b8be60300c7218f366d9790c0d3a211b181d6d172e80b1248e
fetch riscv-toolchain-16-x86_64-lin.tar.gz fc36f1b37f99de54a358115443638023de34e15fe199e718e50cca4d212e7e9f
git -C .reference-sdk submodule update --init lib/tinyusb
test "$(git -C .reference-sdk/lib/tinyusb rev-parse HEAD)" = 86ad6e56c1700e85f1c5678607a762cfe3aa2f47
