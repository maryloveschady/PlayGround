#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CAPTURE_URL="${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
CAPTURE_DIR="${CAPTURE_DIR:?Set CAPTURE_DIR to the evidence output directory}"
RUNTIME_DIR="${RUNTIME_DIR:-${RUNNER_TEMP:-/home/runner/work/_temp}/omgithub-runtime}"
export CAPTURE_URL CAPTURE_DIR RUNTIME_DIR
# Strict mode makes JavaScript/render/network errors a script failure, not a screenshot pass.
export CAPTURE_STRICT=1

/usr/bin/time -p bash -n "$PROJECT_DIR/capture.sh"
/usr/bin/time -p mkdir -p "$CAPTURE_DIR"
if [[ ! -f "$RUNTIME_DIR/scripts/default-capture.mjs" ]]; then
  echo "Capture runtime is unavailable: $RUNTIME_DIR/scripts/default-capture.mjs" >&2
  exit 75
fi
if [[ ! -f "$HOME/.local/share/omgithub-playwright/linux.json" && "$(uname -s)" == Linux ]]; then
  echo 'Playwright browser configuration is unavailable.' >&2
  exit 75
fi
cd "$PROJECT_DIR"
/usr/bin/time -p node "$RUNTIME_DIR/scripts/default-capture.mjs"
