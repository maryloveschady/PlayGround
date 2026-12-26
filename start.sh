#!/usr/bin/env bash
set -euo pipefail

TIMEFORMAT=$'real %R\nuser %U\nsys %S'
timed() { /usr/bin/time -p "$@"; }
PROJECT_DIR="$(timed realpath "$(dirname -- "${BASH_SOURCE[0]}")")"
time cd "$PROJECT_DIR"
PORT="${PORT:-3000}"
export PORT PROJECT_DIR
RUNTIME_DIR="${RUNTIME_DIR:-/home/runner/work/_temp/omgithub-runtime}"
OPENCODE_WEB_DIR="${OPENCODE_WEB_DIR:-/home/runner/work/_temp/omgithub-web}"
export RUNTIME_DIR OPENCODE_WEB_DIR

# This project is dependency-free static HTML; there is nothing to install.
# If a package manifest is added later, install from its lockfile before building.
if [[ -f package.json ]]; then
  if [[ -f package-lock.json ]]; then
    timed npm ci --no-audit --no-fund
  else
    timed npm install --no-audit --no-fund
  fi
fi

if [[ ! -f index.html ]]; then
  printf 'Missing static app entry: %s/index.html\n' "$PROJECT_DIR" >&2
  exit 1
fi
if [[ ! -f dist/index.html ]] || ! timed cmp -s index.html dist/index.html; then
  timed mkdir -p dist
  timed cp index.html dist/index.html
fi
timed mkdir -p "$OPENCODE_WEB_DIR"

# Keep the server in the foreground so the controller can supervise it.
timed node "$PROJECT_DIR/serve.mjs"
