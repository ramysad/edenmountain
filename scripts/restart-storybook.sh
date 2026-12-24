#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

# Include alternate ports used while troubleshooting this repository.
ports=(6006 6007 6008 6009 6010)
for port in "${ports[@]}"; do
  pids="$(lsof -nP -t -iTCP:"$port" -sTCP:LISTEN)" || {
    status=$?
    if [ "$status" -ne 1 ]; then
      echo "Unable to inspect port $port." >&2
      exit "$status"
    fi
    pids=""
  }
  if [ -z "$pids" ]; then
    echo "Port $port is already free."
    continue
  fi
  while IFS= read -r pid; do
    echo "Stopping PID $pid listening on port $port..."
    kill -TERM "$pid"
  done <<< "$pids"
done

for port in "${ports[@]}"; do
  for attempt in {1..20}; do
    if ! lsof -nP -t -iTCP:"$port" -sTCP:LISTEN >/dev/null; then
      break
    fi
    sleep 0.25
  done
  if lsof -nP -t -iTCP:"$port" -sTCP:LISTEN >/dev/null; then
    echo "Port $port is still occupied; restart aborted. No process was force-killed." >&2
    exit 1
  fi
done

# Report real bind errors instead of Storybook's misleading port-occupied prompt.
node --input-type=module -e '
  import { createServer } from "node:net";
  const server = createServer();
  server.once("error", (error) => {
    console.error(`Cannot listen on 127.0.0.1:6006: ${error.code}: ${error.message}`);
    process.exitCode = 1;
  });
  server.listen(6006, "127.0.0.1", () => server.close());
'

echo "Starting canonical Storybook Studio at http://127.0.0.1:6006"
exec npm run storybook -- --ci
