#!/usr/bin/env bash
set -euo pipefail

run_timed() { /usr/bin/time -p "$@"; }
project_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$project_dir"
PORT="${PORT:-3000}"
export PORT

run_timed npm install --ignore-scripts --no-audit --no-fund
run_timed npm run build

output_file="/home/runner/work/_temp/omgithub-web/deployment-output.json"
run_timed mkdir -p "$(dirname "$output_file")"
run_timed node -e 'const fs=require("node:fs");const path=require("node:path");const project=process.argv[1];const directory=path.join(project,"dist");fs.writeFileSync(process.argv[2],JSON.stringify({project,directory},null,2)+"\n")' "$project_dir" "$output_file"

run_timed printf 'Serving %s on port %s\n' "$project_dir/dist" "$PORT"
run_timed python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$project_dir/dist"
