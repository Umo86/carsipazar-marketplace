#!/usr/bin/env bash
REPO=${REPO:-$(cd "$(dirname "$0")/.." && pwd)}
# Rehearsal of the live run: fresh demo database -> catalogue script -> API restart -> storefront build.
set -u
export PATH=/root/.bun/bin:$PATH MEDUSA_DISABLE_TELEMETRY=1 NEXT_TELEMETRY_DISABLED=1
L=/tmp/rehearse.log; : > $L
step() { echo "=== $(date +%T) $*" | tee -a $L; }
step reset-db; $(dirname "$0")/mercur-stack.sh reset-db >> $L 2>&1 || { step "reset-db FAILED"; exit 1; }
step catalogue; cd $REPO/packages/api && CATALOGUE_SELLER_PASSWORD=local-seller-pass bunx medusa exec ./src/scripts/catalogue.ts > /tmp/rehearse-catalogue.log 2>&1 || { step "catalogue FAILED"; tail -30 /tmp/rehearse-catalogue.log >> $L; exit 1; }
tail -25 /tmp/rehearse-catalogue.log >> $L
step restart-api; $(dirname "$0")/mercur-stack.sh restart-api >> $L 2>&1
step rebuild-storefront; $(dirname "$0")/mercur-stack.sh rebuild-storefront >> $L 2>&1 || { step "rebuild FAILED"; exit 1; }
step DONE
