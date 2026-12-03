#!/usr/bin/env bash
# Update the live CarsiPazar server after `git pull`. Run as root from anywhere:
#   bash /opt/mercur/marketplace/deploy/live-update.sh
# What it does, in order: database backup, install packages, database migrations, set the storefront's
# site name and preview mode, load the catalogue (idempotent), restart the API (rebuilds the offer index),
# build the admin and seller panels, build and restart the storefront, refresh its cache, run the checks.
# Before anything is stopped or restarted it checks the settings (step 0) and stops with a message if they are
# half-set or unsafe. PREVIEW=true (the default) also switches checkout off on the API (CHECKOUT_DISABLED).
# It prints no secret values. Log: /var/log/carsipazar-deploy.log
set -uo pipefail

ROOT=/opt/mercur/marketplace
API_DIR=$ROOT/packages/api
SF_DIR=$ROOT/apps/storefront
SF_ENV=$SF_DIR/.env
API_ENV=$API_DIR/.env
LOG=/var/log/carsipazar-deploy.log
CAT_LOG=/var/log/carsipazar-catalogue.log
PW_FILE=/root/carsipazar-sample-shop-password.txt
PREVIEW=${PREVIEW:-true}

export PATH=/root/.bun/bin:/usr/local/bin:$PATH
export MEDUSA_DISABLE_TELEMETRY=1 NEXT_TELEMETRY_DISABLED=1

exec > >(tee -a "$LOG") 2>&1
step() { echo; echo "=== $(date '+%F %T') $*"; }
die() { echo "STOPPED: $*"; exit 1; }
envval() { grep -E "^$2=" "$1" | tail -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//'; }
setenv() { # file key value
  if grep -qE "^$2=" "$1"; then sed -i "s|^$2=.*|$2=$3|" "$1"; else printf '%s=%s\n' "$2" "$3" >> "$1"; fi
}
wait_http() { # url, wanted code, tries
  local i code
  for i in $(seq 1 "${3:-60}"); do
    code=$(curl -s -o /dev/null -m 10 -w '%{http_code}' "$1" || true)
    [ "$code" = "$2" ] && return 0
    sleep 2
  done
  echo "no $2 from $1 (last: $code)"; return 1
}

command -v bun >/dev/null || die "bun not found on PATH"
[ -f "$SF_ENV" ] && [ -f "$API_ENV" ] || die "env files missing"

step "0/10 checks before anything is restarted (names only, never values)"
case "$PREVIEW" in true|false) ;; *) die "PREVIEW must be true or false (got a different value)";; esac
# Stripe: all three settings or none.
STRIPE_NAMES="STRIPE_SECRET_KEY STRIPE_OPERATOR_WEBHOOK_SECRET STRIPE_SELLERS_WEBHOOK_SECRET"
S_HAVE=0; S_MISSING=""
for n in $STRIPE_NAMES; do
  if [ -n "$(envval "$API_ENV" "$n")" ]; then S_HAVE=$((S_HAVE + 1)); else S_MISSING="$S_MISSING $n"; fi
done
if [ "$S_HAVE" -gt 0 ] && [ "$S_HAVE" -lt 3 ]; then
  die "Stripe settings are half-filled in packages/api/.env. Missing:$S_MISSING. Add them (or remove the others) and run this again. Nothing was changed."
fi
[ "$S_HAVE" = 3 ] && echo "Stripe: all three settings present" || echo "Stripe: off (no settings)"
# Email: with a Resend key, the public addresses used in links must be set and must not be localhost.
if [ -n "$(envval "$API_ENV" RESEND_API_KEY)" ]; then
  BAD=""
  for n in STOREFRONT_URL MERCUR_VENDOR_URL ADMIN_URL; do
    v=$(envval "$API_ENV" "$n")
    if [ -z "$v" ] || echo "$v" | grep -qiE '^https?://(localhost|127\.|0\.0\.0\.0|\[::1\])'; then BAD="$BAD $n"; fi
  done
  [ -z "$BAD" ] || die "RESEND_API_KEY is set, but these settings in packages/api/.env are missing or point at localhost:$BAD. Real people would get broken links. Set them to the public https addresses and run this again. Nothing was changed."
  echo "Email: on, link addresses look public"
else
  echo "Email: off (no RESEND_API_KEY)"
fi
# Auto-translation: with a provider chosen, its key must be there (a WARNING only: nothing stops, the feature just stays off).
T_PROVIDER=$(envval "$API_ENV" TRANSLATE_PROVIDER)
case "$T_PROVIDER" in
  anthropic|openai)
    if [ "$T_PROVIDER" = anthropic ]; then T_KEY_NAME=ANTHROPIC_API_KEY; else T_KEY_NAME=OPENAI_API_KEY; fi
    if [ -n "$(envval "$API_ENV" "$T_KEY_NAME")" ]; then
      echo "Auto-translation: on ($T_PROVIDER)"
    else
      echo "WARNING: TRANSLATE_PROVIDER=$T_PROVIDER but $T_KEY_NAME is empty or missing in packages/api/.env. Auto-translation will stay OFF. (Nothing is stopped.)"
    fi ;;
  fake) echo "WARNING: TRANSLATE_PROVIDER=fake is for tests only; real shops would get fake translations. Remove it from packages/api/.env." ;;
  "") echo "Auto-translation: off (no TRANSLATE_PROVIDER)" ;;
  *) echo "WARNING: TRANSLATE_PROVIDER must be anthropic or openai (it is something else). Auto-translation will stay OFF. (Nothing is stopped.)" ;;
esac

step "1/10 database backup"
/usr/local/bin/mercur-backup.sh || die "backup failed"
ls -lh /var/backups/mercur | tail -3

step "2/10 install packages"
cd "$ROOT" || die "no $ROOT"
bun install 2>&1 | tail -5 || die "bun install failed"

step "3/10 database migrations (safe to repeat; adds the Stripe tables once Stripe settings exist)"
cd "$API_DIR" || die "no $API_DIR"
bunx medusa db:migrate > /var/log/carsipazar-migrate.log 2>&1 || { tail -30 /var/log/carsipazar-migrate.log; die "migrations failed (backup from step 1 is in /var/backups/mercur)"; }
grep -E "MODULE:|Migrated|completed" /var/log/carsipazar-migrate.log | tail -8
cd "$ROOT" || die "no $ROOT"

step "4/10 storefront settings"
cp -a "$SF_ENV" "$SF_ENV.bak-$(date +%Y%m%d-%H%M%S)"
setenv "$SF_ENV" NEXT_PUBLIC_SITE_NAME '"CarsiPazar"'
setenv "$SF_ENV" NEXT_PUBLIC_SITE_DESCRIPTION '"Clothing, home, beauty and jewellery from independent shops, in one bag."'
setenv "$SF_ENV" NEXT_PUBLIC_PREVIEW_MODE "$PREVIEW"
grep -qE '^NEXT_PUBLIC_HIDE_EMPTY_CATEGORIES=' "$SF_ENV" || setenv "$SF_ENV" NEXT_PUBLIC_HIDE_EMPTY_CATEGORIES false
chmod 600 "$SF_ENV"
# Server-side checkout switch: the same PREVIEW value that closes the storefront closes checkout on the API.
cp -a "$API_ENV" "$API_ENV.bak-$(date +%Y%m%d-%H%M%S)"
setenv "$API_ENV" CHECKOUT_DISABLED "$PREVIEW"
if [ "$PREVIEW" = true ] && [ -z "$(envval "$API_ENV" CHECKOUT_PASS)" ]; then
  setenv "$API_ENV" CHECKOUT_PASS "$(openssl rand -hex 16)"
  echo "CHECKOUT_PASS: created on the server (not shown). The owner's private test link is described in deploy/STRIPE-SETUP.md."
fi
chmod 600 "$API_ENV"
echo "checkout switched off on the API: $(envval "$API_ENV" CHECKOUT_DISABLED)"
echo "storefront setting names now present:"; cut -d= -f1 "$SF_ENV" | grep -v '^#' | grep . | tr '\n' ' '; echo
echo "preview mode: $(envval "$SF_ENV" NEXT_PUBLIC_PREVIEW_MODE)"

step "5/10 catalogue"
[ -f "$PW_FILE" ] || (umask 077; openssl rand -hex 12 > "$PW_FILE")
chmod 600 "$PW_FILE"
REVAL_SECRET=$(envval "$SF_ENV" REVALIDATE_SECRET)
cd "$API_DIR" || die "no $API_DIR"
CATALOGUE_SELLER_PASSWORD=$(cat "$PW_FILE") \
STOREFRONT_REVALIDATE_URL= STOREFRONT_REVALIDATE_SECRET= \
  bunx medusa exec ./src/scripts/catalogue.ts > "$CAT_LOG" 2>&1
RC=$?
if [ $RC -ne 0 ] || ! grep -q '"totals"' "$CAT_LOG"; then
  echo "catalogue script did not finish (exit $RC). Last lines:"; tail -40 "$CAT_LOG"; die "catalogue failed"
fi
grep -E '"(demo_[a-z_]+|store_updated|categories_created|categories_updated|sellers_created|products_created|offers_created|sale_products|index)"' "$CAT_LOG" | cut -c1-200
sed -n '/"totals"/,/}/p' "$CAT_LOG"
echo "sample shop sign-in password is in $PW_FILE (root only); it is not printed here"

step "6/10 restart API (rebuilds the offer index)"
systemctl restart mercur-api || die "could not restart mercur-api"
wait_http http://127.0.0.1:9000/health 200 90 || die "API did not come back"
sleep 30
PK=$(envval "$SF_ENV" NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY)
# The API's "count" field is an estimate, so count real rows: with EXPECT offers in the catalogue,
# the page starting at the last offer must hold exactly one row (none = still indexing, two = stale index).
EXPECT=$(grep -o '"offers": [0-9]*' "$CAT_LOG" | tail -1 | grep -o '[0-9]*$')
[ -n "$EXPECT" ] || die "could not read the expected offer count from $CAT_LOG"
OK=0
for i in $(seq 1 40); do
  N=$(curl -s -g -m 20 -H "x-publishable-api-key: $PK" "http://127.0.0.1:9000/store/offers?limit=2&offset=$((EXPECT - 1))&fields=id" | grep -o '"id":' | wc -l)
  echo "rows from offer $EXPECT onward: $N (want 1)"
  [ "$N" = 1 ] && { OK=1; break; }
  sleep 5
done
[ "$OK" = 1 ] || die "offer index did not rebuild to $EXPECT offers"

step "7/10 build the admin and seller panels (served as files from apps/*/dist)"
# A panel is rebuilt only when its backend address is written down in apps/<panel>/.env
# (VITE_MERCUR_BACKEND_URL), so a build can never bake in the localhost default.
# Each panel is built into a temporary folder first and checked (the backend address is inside the bundle and the
# page loads its files from the right path). Only then is it swapped into dist, the old one kept as dist.previous.
# On any failure the working panel is left untouched and the update goes on without it.
PANEL_FAIL=""
for app in admin vendor; do
  APP_DIR=$ROOT/apps/$app
  case $app in admin) BASEPATH=/dashboard;; vendor) BASEPATH=/seller;; esac
  # PANEL_BASE=/ in apps/<panel>/.env: the panel is built for the root of its own subdomain.
  PB=$(envval "$APP_DIR/.env" PANEL_BASE 2>/dev/null || true)
  [ -n "$PB" ] && BASEPATH=${PB%/}
  BURL=$( { envval "$APP_DIR/.env" VITE_MERCUR_BACKEND_URL; envval "$APP_DIR/.env" MERCUR_BACKEND_URL; } 2>/dev/null | grep . | head -1)
  if [ -z "$BURL" ]; then
    echo "$app panel: NOT rebuilt (no VITE_MERCUR_BACKEND_URL in apps/$app/.env; see deploy/STRIPE-SETUP.md)"
    continue
  fi
  NEW=$APP_DIR/dist.new
  rm -rf "$NEW"
  if ! (cd "$APP_DIR" && bunx tsc -b && bunx vite build --outDir "$NEW" --emptyOutDir) > "/var/log/carsipazar-$app-build.log" 2>&1; then
    tail -20 "/var/log/carsipazar-$app-build.log"; rm -rf "$NEW"
    echo "$app panel: build FAILED; the working panel in apps/$app/dist was not touched"; PANEL_FAIL="$PANEL_FAIL $app"; continue
  fi
  if ! grep -rqF -- "$BURL" "$NEW/assets" 2>/dev/null; then
    rm -rf "$NEW"; echo "$app panel: built bundle does not contain the backend address $BURL; NOT swapped in, working panel untouched"; PANEL_FAIL="$PANEL_FAIL $app"; continue
  fi
  if ! grep -qF "src=\"$BASEPATH/assets/" "$NEW/index.html" 2>/dev/null; then
    rm -rf "$NEW"; echo "$app panel: built page does not load from $BASEPATH/assets; NOT swapped in, working panel untouched"; PANEL_FAIL="$PANEL_FAIL $app"; continue
  fi
  rm -rf "$APP_DIR/dist.previous"
  [ -d "$APP_DIR/dist" ] && mv "$APP_DIR/dist" "$APP_DIR/dist.previous"
  mv "$NEW" "$APP_DIR/dist"
  echo "$app panel: built for $BURL, checked, swapped in (previous kept as apps/$app/dist.previous)"
done
[ -z "$PANEL_FAIL" ] || echo "WARNING: panel(s) not updated:$PANEL_FAIL (the old ones keep working). See /var/log/carsipazar-<panel>-build.log"

step "8/10 build storefront (site is briefly unavailable)"
systemctl stop mercur-storefront
cd "$SF_DIR" || die "no $SF_DIR"
rm -rf .next/cache/fetch-cache 2>/dev/null
if ! bun run build > /var/log/carsipazar-build.log 2>&1; then
  echo "first build attempt failed; retrying once"
  if ! bun run build > /var/log/carsipazar-build.log 2>&1; then
    tail -40 /var/log/carsipazar-build.log
    systemctl start mercur-storefront
    die "storefront build failed (old build may be damaged; see /var/log/carsipazar-build.log)"
  fi
fi
tail -4 /var/log/carsipazar-build.log

step "9/10 start storefront and refresh its cache"
systemctl start mercur-storefront || die "could not start mercur-storefront"
wait_http http://127.0.0.1:13000/gb 200 60 || die "storefront did not come back"
if [ -n "$REVAL_SECRET" ]; then
  curl -s -m 30 -o /dev/null -w 'cache refresh: %{http_code}\n' -X POST http://127.0.0.1:13000/api/revalidate \
    -H 'Content-Type: application/json' -H "x-revalidate-secret: $REVAL_SECRET" \
    -d '{"tags":["products","offers","categories","sellers","collections","regions"]}'
fi

step "10/10 checks"
bash "$API_DIR/src/scripts/check-catalogue.sh" http://127.0.0.1:9000 "$PK" | grep -E 'FAIL|CHECK' || true
for u in / /gb /tr /gb/categories/women /tr/categories/women /gb/categories/jewellery /gb/sale /gb/sellers /gb/help /tr/help /sitemap.xml /gb/products/does-not-exist /tr/products/does-not-exist; do
  printf '%-36s %s\n' "$u" "$(curl -s -o /dev/null -m 30 -w '%{http_code}' "http://127.0.0.1:13000$u")"
done
systemctl is-active mercur-api mercur-storefront
step "finished"
