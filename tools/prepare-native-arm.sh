#!/usr/bin/env bash
# Native Linux x86_64 comparator; never downloaded by the learner browser.
set -euo pipefail
cd "$(dirname "$0")/.."
dir="${1:-.native-tools/arm}"
mkdir -p "$dir"
pkg=binutils-arm-none-eabi_2.44-3+23+b1_amd64.deb
if [ ! -f "$dir/$pkg" ];then curl -fL --retry 2 "https://deb.debian.org/debian/pool/main/b/binutils-arm-none-eabi/$pkg" -o "$dir/$pkg";fi
echo "c9c4944e54de852536b4f6a238a682c38a6243cdc2843dd1c4f587e046c0615b  $dir/$pkg" | sha256sum -c -
dpkg-deb -x "$dir/$pkg" "$dir"
