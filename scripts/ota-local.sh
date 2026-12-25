#!/bin/sh
# The update server and its public key are local configuration, not source.
# Without them the app builds and never asks for updates, the safe default.
set -eu
cd "$(dirname "$0")/.."
[ -f src/ota-local.ts ] || cp src/ota-local.example.ts src/ota-local.ts
