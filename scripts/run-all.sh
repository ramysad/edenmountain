#!/usr/bin/env bash
# Stops every local dev server of this repo, rebuilds the packages once and starts them all again.
#   npm run run:all              restart everything
#   npm run run:all -- stop      stop everything
#   npm run run:builder          restart only the Studio Storybook, the config server and Builder
#   npm run run:builder -- stop  stop only those three
set -uo pipefail
cd "$(dirname "$0")/.."
ROOT="$PWD"
LOGS="$ROOT/.artifacts/run-all"
mkdir -p "$LOGS"

# name|port|command (run from the repo root)
SERVERS=(
  "Studio Storybook|6006|./node_modules/.bin/storybook dev -p 6006 --host 127.0.0.1 -c apps/storybook-studio/.storybook --ci --no-open"
  "Config server|6010|node packages/config-server/dist/cli.js"
  "React demo|6020|npm --workspace @uxms/react-demo run dev"
  "Builder|6030|npm --workspace @uxms/builder run dev"
)

# The builder preset leaves the other servers running and prepares packages incrementally, like npm run dev.
PREPARE="build:packages"
if [ "${1:-}" = "builder" ]; then
  shift
  selected=()
  for entry in "${SERVERS[@]}"; do
    case "$entry" in *"|6006|"* | *"|6010|"* | *"|6030|"*) selected+=("$entry") ;; esac
  done
  SERVERS=("${selected[@]}")
  PREPARE="studio:prepare"
fi

stop_port() {
  local port=$1 pids
  pids=$(lsof -nP -t -iTCP:"$port" -sTCP:LISTEN 2>/dev/null) || true
  [ -z "$pids" ] && return 0
  kill -TERM $pids 2>/dev/null || true
  for _ in {1..20}; do lsof -nP -t -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1 || return 0; sleep 0.25; done
  kill -KILL $(lsof -nP -t -iTCP:"$port" -sTCP:LISTEN 2>/dev/null) 2>/dev/null || true
  sleep 0.5
  ! lsof -nP -t -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1
}

echo "Stopping dev servers..."
ports=""
for entry in "${SERVERS[@]}"; do
  IFS='|' read -r name port _ <<< "$entry"
  stop_port "$port" || { echo "  $name: port $port is still busy" >&2; exit 1; }
  ports+="$port "
done
echo "  ports ${ports% } are free"
[ "${1:-}" = "stop" ] && exit 0

echo "Building packages..."
npm run "$PREPARE" > "$LOGS/build-packages.log" 2>&1 || { echo "  build failed, see $LOGS/build-packages.log" >&2; exit 1; }

echo "Starting servers (logs in .artifacts/run-all/)..."
for entry in "${SERVERS[@]}"; do
  IFS='|' read -r name port command <<< "$entry"
  log="$LOGS/$(echo "$name" | tr 'A-Z ' 'a-z-').log"
  nohup bash -c "cd \"$ROOT\" && $command" > "$log" 2>&1 < /dev/null &
done

printf "\n%-20s %-28s %s\n" "Server" "URL" "Status"
failed=0
for entry in "${SERVERS[@]}"; do
  IFS='|' read -r name port _ <<< "$entry"
  status="not responding (see log)"
  for _ in {1..240}; do
    if curl -s -o /dev/null --max-time 2 "http://127.0.0.1:$port/"; then status="running"; break; fi
    sleep 0.5
  done
  [ "$status" = "running" ] || failed=1
  printf "%-20s %-28s %s\n" "$name" "http://127.0.0.1:$port" "$status"
done
exit $failed
