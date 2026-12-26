#!/usr/bin/env bash
set -euo pipefail

TIMEFORMAT=$'real %R\nuser %U\nsys %S'
timed() { /usr/bin/time -p "$@"; }
: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL.}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to the evidence output directory.}"

PROJECT_DIR="$(timed realpath "$(dirname -- "${BASH_SOURCE[0]}")")"
CAPTURE_DIR="$(timed realpath -m -- "$CAPTURE_DIR")"
case "$CAPTURE_DIR/" in
  "$PROJECT_DIR/"*) printf 'CAPTURE_DIR must be outside the project: %s\n' "$CAPTURE_DIR" >&2; exit 1 ;;
esac
RUNTIME_DIR="${RUNTIME_DIR:-/home/runner/work/_temp/omgithub-runtime}"
export CAPTURE_URL CAPTURE_DIR
export CAPTURE_READY_SELECTOR='#game'
export CAPTURE_STRICT=1

timed mkdir -p "$CAPTURE_DIR"
timed node "$RUNTIME_DIR/scripts/default-capture.mjs"
