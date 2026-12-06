#!/usr/bin/env bash
# Runs the API and the web app side by side; Ctrl+C stops both.
set -euo pipefail
cd "$(dirname "$0")/.."

set -a
# shellcheck disable=SC1091
[ -f .env ] && source .env
set +a

API_PORT="${API_PORT:-8000}"
WEB_PORT="${WEB_PORT:-3000}"

pids=()
cleanup() {
  for pid in "${pids[@]}"; do kill "$pid" 2>/dev/null || true; done
}
trap cleanup EXIT INT TERM

(cd apps/api && uv run uvicorn app.main:app --reload --port "$API_PORT") &
pids+=($!)
(cd apps/web && pnpm dev --port "$WEB_PORT") &
pids+=($!)

echo "API  -> http://localhost:${API_PORT}/api/v1/health"
echo "Web  -> http://localhost:${WEB_PORT}"
while kill -0 "${pids[0]}" 2>/dev/null && kill -0 "${pids[1]}" 2>/dev/null; do sleep 1; done
