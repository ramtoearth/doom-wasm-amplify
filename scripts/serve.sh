#!/usr/bin/env sh
set -eu

PORT="${PORT:-8080}"

echo "Serving dist/ at http://127.0.0.1:${PORT}"
echo "Press Ctrl+C to stop the server."

exec python3 -m http.server "$PORT" --bind 127.0.0.1 --directory dist
