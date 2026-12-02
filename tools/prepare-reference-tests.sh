#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ref=fbf2e99730936310d54ed356467d2178d05d3328
src="${1:-.reference-tests}"
if [ ! -d "$src/.git" ]; then
  git init "$src"
  git -C "$src" remote add origin https://github.com/riscv-software-src/riscv-tests.git
  git -C "$src" fetch --depth=1 origin "$ref"
  git -C "$src" checkout --detach FETCH_HEAD
fi
test "$(git -C "$src" rev-parse HEAD)" = "$ref"

sdk_ref=079c6f39023649b154152db30f1d781e884879bc
sdk=.reference-sdk
if [ ! -d "$sdk/.git" ]; then
  git init "$sdk"
  git -C "$sdk" remote add origin https://github.com/raspberrypi/pico-sdk.git
  git -C "$sdk" fetch --depth=1 origin "$sdk_ref"
  git -C "$sdk" checkout --detach FETCH_HEAD
fi
test "$(git -C "$sdk" rev-parse HEAD)" = "$sdk_ref"
