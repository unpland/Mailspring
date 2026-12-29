#!/bin/sh
# Usage: build.sh [arm64|x86_64]
set -e
cd "$(dirname "$0")"
mkdir -p build
clang -bundle -undefined dynamic_lookup -fobjc-arc -O2 -Wall -mmacosx-version-min=12.0 \
  -arch "${1:-$(uname -m)}" -framework AppKit -o build/window-drag.node window-drag.m
