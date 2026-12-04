#!/usr/bin/env bash
# Build and run ONE copy of the storefront on its own port, without touching any other process.
#   sf.sh rebuild <storefront-dir> <port>   build (retries once: the first Next build after a clean prints a
#                                            SecurityFatalError and exits 1; the second succeeds), then (re)start
#   sf.sh start|stop|status <storefront-dir> <port>
# The process group id is kept in /tmp/sf-<port>.pgid; only that group is ever signalled. Log: /tmp/sf-<port>.log
set -u
cmd=${1:-}; dir=${2:-}; port=${3:-}
[ -n "$cmd" ] && [ -n "$dir" ] && [ -n "$port" ] || { echo "usage: sf.sh rebuild|start|stop|status <storefront-dir> <port>"; exit 1; }
pf=/tmp/sf-$port.pgid; log=/tmp/sf-$port.log
export PATH=/root/.bun/bin:$PATH
stop() { [ -f "$pf" ] || return 0; pg=$(cat "$pf"); kill -TERM -- "-$pg" 2>/dev/null; for i in 1 2 3 4 5 6 7 8; do kill -0 -- "-$pg" 2>/dev/null || break; sleep 0.5; done; kill -KILL -- "-$pg" 2>/dev/null; rm -f "$pf"; }
start() {
  stop
  if curl -s -o /dev/null -m 2 "http://127.0.0.1:$port/"; then echo "ERROR: port $port is in use by something this script did not start"; exit 2; fi
  cd "$dir" || exit 1
  NODE_ENV=production setsid nohup bun run start -- -p "$port" -H 127.0.0.1 > "$log" 2>&1 3>&- 4>&- 5>&- 6>&- 7>&- 8>&- 9>&- &   # do not let the server inherit a caller's lock fd
  echo $! > "$pf"
  for i in $(seq 1 40); do code=$(curl -s -o /dev/null -m 3 -w '%{http_code}' "http://127.0.0.1:$port/gb"); [ "$code" = 200 ] && { echo "storefront up on http://localhost:$port/gb"; return 0; }; sleep 1; done
  echo "ERROR: storefront did not answer on port $port; see $log"; exit 3
}
case "$cmd" in
  stop) stop ;;
  start) start ;;
  status) if [ -f "$pf" ] && kill -0 -- "-$(cat "$pf")" 2>/dev/null; then echo "UP port $port"; else echo "DOWN port $port"; exit 1; fi ;;
  rebuild)
    stop; cd "$dir" || exit 1
    bun run build > "/tmp/sf-$port.build.log" 2>&1 || { echo "first build attempt did not finish cleanly; retrying"; bun run build > "/tmp/sf-$port.build.log" 2>&1 || { echo "BUILD FAILED; see /tmp/sf-$port.build.log"; tail -25 "/tmp/sf-$port.build.log"; exit 4; }; }
    echo "build ok"; start ;;
  *) echo "unknown command"; exit 1 ;;
esac
