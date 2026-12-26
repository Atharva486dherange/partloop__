#!/bin/bash
set -eu

web_port=${PORT:-10000}
api_port=8000
if [[ "$web_port" == "$api_port" ]]; then
  api_port=8001
fi
export PARTLOOP_API_URL="http://127.0.0.1:$api_port"

python -m uvicorn partloop.main:app --app-dir apps/api --host 127.0.0.1 --port "$api_port" &
api_pid=$!
node node_modules/next/dist/bin/next start apps/web --hostname 0.0.0.0 --port "$web_port" &
web_pid=$!

shutdown() {
  kill "$api_pid" "$web_pid" 2>/dev/null || true
  wait "$api_pid" "$web_pid" 2>/dev/null || true
}
trap shutdown EXIT
trap 'exit 0' TERM INT
wait -n "$api_pid" "$web_pid"
# Exit if either service stops so the host can replace the instance.
exit 1
