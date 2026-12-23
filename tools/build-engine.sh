#!/bin/sh
# C++ nach WebAssembly, nur clang und wasm-ld nötig
set -e; cd "$(dirname "$0")/.."
clang++ --target=wasm32 -std=c++20 -O3 -ffast-math -fno-exceptions -fno-rtti -fno-builtin-memset -fno-builtin-memcpy -fno-threadsafe-statics -nostdlib -msimd128 -mbulk-memory \
  -Wall -Wextra -Wno-unused-parameter -Wno-missing-field-initializers -Wl,--no-entry -Wl,--strip-all -Wl,--export-memory -Wl,-z,stack-size=131072 -Wl,--initial-memory=8388608 -o src/assets/engine.wasm src/engine/engine.cpp
ls -l src/assets/engine.wasm
