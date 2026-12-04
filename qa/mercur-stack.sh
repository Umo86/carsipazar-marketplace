#!/usr/bin/env bash
# Local Mercur stack manager (Postgres 16 :5440, Redis :6390, API :9000, storefront :13000).
# Usage: mercur-stack.sh {up|down|status|restart-api|restart-storefront|rebuild-storefront|rebuild-api|reset-db}
# Every service is started with setsid (own session + process group); the group id is recorded in
# /tmp/mercur-stack/<name>.pid and ONLY that group is ever signalled. No pkill/killall/kill-by-name.
set -uo pipefail

REPO=${REPO:-$(cd "$(dirname "$0")/.." && pwd)}
API_DIR=$REPO/packages/api
SF_DIR=$REPO/apps/storefront
S=/tmp/mercur-stack
PGDATA=/tmp/pg-mercur
PGBIN=/usr/lib/postgresql/16/bin
PGPORT=5440
REDIS_PORT=6390
API_PORT=9000
SF_PORT=13000
DB=mercur
ADMIN_EMAIL=admin@local.test
ADMIN_PASS=local-admin-pass
export PATH=/root/.bun/bin:$PATH
export MEDUSA_DISABLE_TELEMETRY=1 NEXT_TELEMETRY_DISABLED=1

mkdir -p "$S"; chmod 777 "$S"

log() { echo "[mercur-stack] $*"; }
psql_pg() { runuser -u postgres -- "$PGBIN/psql" -h 127.0.0.1 -p $PGPORT "$@"; }

# ---------- process-group helpers ----------
pgid_file() { echo "$S/$1.pid"; }
group_alive() { # any non-zombie process in group $1
  local g=$1
  [ -n "$g" ] || return 1
  ps -eo pgid=,stat= 2>/dev/null | awk -v g="$g" '$1==g && $2 !~ /^Z/ {f=1} END{exit !f}'
}
svc_alive() { # recorded group still alive?
  local f; f=$(pgid_file "$1"); [ -f "$f" ] || return 1
  group_alive "$(cat "$f")"
}
start_group() { # name, logfile, command string (run through bash -c, as session leader)
  local name=$1 logf=$2; shift 2
  local pf; pf=$(pgid_file "$name")
  # `echo $$` inside the new session = session/group leader pid = pgid
  setsid bash -c "echo \$\$ > '$pf'; exec $*" >>"$logf" 2>&1 < /dev/null &
  for _ in 1 2 3 4 5 6 7 8 9 10; do [ -s "$pf" ] && break; sleep 0.2; done
}
stop_group() { # name, signal
  local name=$1 sig=${2:-TERM} f; f=$(pgid_file "$name")
  [ -f "$f" ] || { return 0; }
  local g; g=$(cat "$f")
  if group_alive "$g"; then
    kill -"$sig" -- "-$g" 2>/dev/null
    for _ in $(seq 1 60); do group_alive "$g" || break; sleep 0.5; done
    if group_alive "$g"; then log "$name did not exit on SIG$sig, sending KILL to its group $g"; kill -KILL -- "-$g" 2>/dev/null; sleep 1; fi
  fi
  rm -f "$f"
  log "$name stopped"
}

# ---------- health ----------
pg_ok()    { "$PGBIN/pg_isready" -h 127.0.0.1 -p $PGPORT -q; }
redis_ok() { [ "$(redis-cli -p $REDIS_PORT ping 2>/dev/null)" = "PONG" ]; }
api_ok()   { [ "$(curl -s -m 5 http://127.0.0.1:$API_PORT/health)" = "OK" ]; }
sf_ok()    { [ "$(curl -s -m 20 -o /dev/null -w '%{http_code}' http://127.0.0.1:$SF_PORT/gb)" = "200" ]; }
wait_for() { # fn, label, seconds
  local fn=$1 label=$2 secs=$3 i
  for ((i=0;i<secs;i++)); do $fn && return 0; sleep 1; done
  log "TIMEOUT waiting for $label (see $S/*.log)"; return 1
}

# ---------- services ----------
start_pg() {
  if pg_ok; then return 0; fi
  if [ ! -f "$PGDATA/PG_VERSION" ]; then
    log "initialising Postgres data dir $PGDATA"
    mkdir -p "$PGDATA"; chown postgres "$PGDATA"
    runuser -u postgres -- "$PGBIN/initdb" -D "$PGDATA" -A trust -U postgres >/dev/null || return 1
  fi
  rm -f "$PGDATA/postmaster.pid" 2>/dev/null   # stale lock if previous group is gone
  : >> "$S/postgres.log"; chmod 666 "$S/postgres.log"
  log "starting postgres on 127.0.0.1:$PGPORT"
  start_group postgres "$S/postgres.log" \
    "runuser -u postgres -- $PGBIN/postgres -D $PGDATA -p $PGPORT -c listen_addresses=127.0.0.1 -c unix_socket_directories=/tmp"
  wait_for pg_ok postgres 30
}
start_redis() {
  redis_ok && return 0
  log "starting redis on 127.0.0.1:$REDIS_PORT"
  start_group redis "$S/redis.log" "redis-server --port $REDIS_PORT --bind 127.0.0.1 --save '' --appendonly no"
  wait_for redis_ok redis 15
}
db_exists() { [ "$(psql_pg -Atc "select 1 from pg_database where datname='$DB'" 2>/dev/null)" = "1" ]; }
start_api() {
  api_ok && return 0
  if svc_alive api; then log "api process exists but is not healthy yet"; else
    if [ ! -d "$API_DIR/.medusa/server" ]; then log "no backend build found, building"; build_api || return 1; fi
    log "starting api on 127.0.0.1:$API_PORT"
    start_group api "$S/api.log" "env NODE_ENV=production bash -c 'cd $API_DIR && exec bun run start -- -H 127.0.0.1'"
  fi
  wait_for api_ok api 180
}
start_storefront() {
  sf_ok && return 0
  if ! svc_alive storefront; then
    if [ ! -f "$SF_DIR/.next/BUILD_ID" ]; then log "no storefront build found, building"; build_storefront || return 1; fi
    log "starting storefront on 127.0.0.1:$SF_PORT"
    start_group storefront "$S/storefront.log" "bash -c 'cd $SF_DIR && exec bun run start -- -p $SF_PORT -H 127.0.0.1'"
  fi
  wait_for sf_ok storefront 120
}
build_api() { (cd "$API_DIR" && bun run build) >"$S/api-build.log" 2>&1 || { log "api build FAILED, see $S/api-build.log"; return 1; }; }
build_storefront() {
  # Storefront build prerenders pages against the API, so the API must be healthy.
  api_ok || { log "api must be up to build the storefront"; return 1; }
  (cd "$SF_DIR" && bun run build) >"$S/storefront-build.log" 2>&1
  if [ ! -f "$SF_DIR/.next/BUILD_ID" ] || grep -q "SecurityFatalError" "$S/storefront-build.log"; then
    # Next 16.4.2 prints a one-off 'upgrade recommendation' and exits 1 on the first build after a clean .next; retry once.
    log "first build attempt did not finish cleanly, retrying once"
    (cd "$SF_DIR" && bun run build) >>"$S/storefront-build.log" 2>&1 || { log "storefront build FAILED, see $S/storefront-build.log"; return 1; }
  fi
}
publishable_key() { psql_pg -d $DB -Atc "select token from api_key where type='publishable' order by created_at limit 1"; }

cmd_status() {
  local rc=0 f
  for n in postgres redis api storefront; do
    local state="down" g="-"
    f=$(pgid_file $n); [ -f "$f" ] && g=$(cat "$f")
    case $n in
      postgres) pg_ok && state="UP";; redis) redis_ok && state="UP";;
      api) api_ok && state="UP";; storefront) sf_ok && state="UP";;
    esac
    printf '%-11s %-5s pgid=%-8s log=%s/%s.log\n' "$n" "$state" "$g" "$S" "$n"
    [ "$state" = UP ] || rc=1
  done
  echo "urls: storefront http://localhost:$SF_PORT/gb | api http://localhost:$API_PORT/health | vendor http://localhost:$API_PORT/seller | admin http://localhost:$API_PORT/dashboard"
  db_exists && echo "publishable key: $(publishable_key)"
  return $rc
}

cmd_up() {
  start_pg || return 1
  start_redis || return 1
  if ! db_exists; then log "database '$DB' missing, bootstrapping via reset-db"; cmd_reset_db; return $?; fi
  start_api || return 1
  start_storefront || return 1
  cmd_status
}
cmd_down() {
  stop_group storefront TERM
  stop_group api TERM
  stop_group redis TERM
  stop_group postgres INT   # fast shutdown
}
cmd_restart_api() { stop_group api TERM; start_pg && start_redis && start_api && cmd_status; }
cmd_restart_storefront() { stop_group storefront TERM; start_storefront && cmd_status; }
cmd_rebuild_storefront() {
  stop_group storefront TERM
  start_pg && start_redis && start_api || return 1
  log "building storefront (slow)"; build_storefront || return 1
  start_storefront && cmd_status
}
cmd_rebuild_api() {
  stop_group storefront TERM; stop_group api TERM
  log "building api"; build_api || return 1
  start_api && start_storefront && cmd_status
}

cmd_reset_db() {
  start_pg || return 1
  start_redis || return 1
  local had_sf=0; svc_alive storefront && had_sf=1
  stop_group storefront TERM
  stop_group api TERM
  log "dropping and recreating database '$DB'"
  psql_pg -d postgres -c "drop database if exists $DB with (force)" >/dev/null || return 1
  psql_pg -d postgres -c "create database $DB" >/dev/null || return 1
  redis-cli -p $REDIS_PORT flushall >/dev/null 2>&1
  cd "$API_DIR" || return 1
  log "migrating"; bunx medusa db:migrate >"$S/db-migrate.log" 2>&1 || { log "migrate FAILED, see $S/db-migrate.log"; return 1; }
  log "seeding (seed.ts)"; bunx medusa exec ./src/scripts/seed.ts >"$S/db-seed.log" 2>&1 || { log "seed FAILED, see $S/db-seed.log"; return 1; }
  log "applying uk-gbp.ts"; bunx medusa exec ./src/scripts/uk-gbp.ts >"$S/db-ukgbp.log" 2>&1 || { log "uk-gbp FAILED, see $S/db-ukgbp.log"; return 1; }
  log "creating admin $ADMIN_EMAIL"; bunx medusa user -e "$ADMIN_EMAIL" -p "$ADMIN_PASS" >"$S/db-admin.log" 2>&1 || { log "admin user FAILED, see $S/db-admin.log"; return 1; }
  local key; key=$(publishable_key)
  [ -n "$key" ] || { log "no publishable key found"; return 1; }
  if grep -q '^NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=' "$SF_DIR/.env" 2>/dev/null; then
    sed -i "s|^NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=.*|NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=$key|" "$SF_DIR/.env"
  else
    echo "NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=$key" >> "$SF_DIR/.env"
  fi
  log "NEW PUBLISHABLE KEY: $key  (written to apps/storefront/.env)"
  start_api || return 1
  # NEXT_PUBLIC_* values are inlined at build time, so a new key needs a storefront rebuild.
  log "rebuilding storefront with the new key (slow)"
  build_storefront || return 1
  start_storefront || return 1
  cmd_status
}

case "${1:-}" in
  up) cmd_up;;
  down) cmd_down;;
  status) cmd_status;;
  restart-api) cmd_restart_api;;
  restart-storefront) cmd_restart_storefront;;
  rebuild-storefront) cmd_rebuild_storefront;;
  rebuild-api) cmd_rebuild_api;;
  reset-db) cmd_reset_db;;
  *) echo "usage: $0 {up|down|status|restart-api|restart-storefront|rebuild-storefront|rebuild-api|reset-db}"; exit 2;;
esac
