#!/usr/bin/env bash
# Checks the catalogue created by catalogue.ts through the Store API.
#
#   ./check-catalogue.sh <api-base-url> <publishable-key> [expected-products]
#   ./check-catalogue.sh http://127.0.0.1:9000 pk_xxx
#
# Needs curl and jq. Prints PASS/FAIL per check; exit code 1 if any check fails.
set -uo pipefail

BASE="${1:?usage: check-catalogue.sh <api-base-url> <publishable-key> [expected-products]}"
BASE="${BASE%/}"
PK="${2:?publishable key required}"
EXPECT_PRODUCTS="${3:-110}"
H=(-H "x-publishable-api-key: $PK")

FAILS=0
pass() { echo "PASS  $1"; }
fail() { echo "FAIL  $1 ${2:+($2)}"; FAILS=$((FAILS + 1)); }
check() { # name, condition-result (0 = pass), detail
  if [ "$2" = "0" ]; then pass "$1"; else fail "$1" "${3:-}"; fi
}
get() { curl -s -g --max-time 60 "${H[@]}" "$BASE$1"; }

TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT

# Walk a paginated list endpoint; write one merged JSON array of $key items to $4.
list_all() { # path-with-query, key, page-size, output-file
  local path="$1" key="$2" size="${3:-100}" out="$4" offset=0 n i=0
  rm -f "$TMP"/page.*
  while :; do
    get "$path&limit=$size&offset=$offset" > "$TMP/page.$i"
    n=$(jq ".${key} | length" "$TMP/page.$i" 2>/dev/null || echo 0)
    [ "$n" -gt 0 ] 2>/dev/null || break
    offset=$((offset + size)); i=$((i + 1))
    [ "$n" -lt "$size" ] && break
  done
  if ls "$TMP"/page.* >/dev/null 2>&1; then
    jq -s "map(.${key} // []) | add // []" "$TMP"/page.* > "$out"
  else
    echo "[]" > "$out"
  fi
}

DEPTS="women men boys girls baby home furniture beauty jewellery gifts sports"

echo "== CarsiPazar catalogue check against $BASE =="

[ "$(curl -s --max-time 20 "$BASE/health")" = "OK" ]; check "API health" $?

REGION_ID=$(get "/store/regions" | jq -r '.regions[0].id // empty')
REGION_CUR=$(get "/store/regions" | jq -r '.regions[0].currency_code // empty')
[ -n "$REGION_ID" ] && [ "$REGION_CUR" = "gbp" ]; check "region exists and is GBP" $? "region=$REGION_ID currency=$REGION_CUR"

# ------------------------------------------------------------------ categories
list_all "/store/product-categories?fields=id,handle,name,rank,parent_category_id,metadata" product_categories 100 "$TMP/cats.json"; CATS=$(cat "$TMP/cats.json")
N_ALL=$(echo "$CATS" | jq length)
ROOTS=$(echo "$CATS" | jq '[.[] | select(.parent_category_id == null)] | sort_by(.rank)')
ROOT_HANDLES=$(echo "$ROOTS" | jq -r '[.[].handle] | join(" ")')
[ "$ROOT_HANDLES" = "$DEPTS" ]; check "11 department roots in order" $? "got: $ROOT_HANDLES"
N_DEPT=$(echo "$CATS" | jq '[.[] | select(.metadata.level == "department")] | length')
N_GROUP=$(echo "$CATS" | jq '[.[] | select(.metadata.level == "group")] | length')
N_CAT=$(echo "$CATS" | jq '[.[] | select(.metadata.level == "category")] | length')
[ "$N_DEPT" = 11 ]; check "11 departments (metadata.level)" $? "got $N_DEPT"
[ "$N_GROUP" = 54 ]; check "54 groups" $? "got $N_GROUP"
[ "$N_CAT" = 347 ]; check "347 categories" $? "got $N_CAT"
N_BAD=$(echo "$CATS" | jq '[.[] | select(.metadata.level == "department" and ((.metadata.image // "") == "" or (.metadata.banner // "") == ""))] | length')
[ "$N_BAD" = 0 ]; check "every department has metadata image and banner" $? "$N_BAD missing"
N_GIMG=$(echo "$CATS" | jq '[.[] | select(.metadata.level == "group" and (.metadata.image // "") != "")] | length')
[ "$N_GIMG" -gt 0 ]; check "groups carry images where a photo exists" $? "$N_GIMG with image"
N_BADIMG=$(echo "$CATS" | jq '[.[] | .metadata | select(. != null) | (.image, .banner) | select(. != null and (contains("?") or (startswith("https://images.pexels.com/") | not)))] | length')
[ "$N_BADIMG" = 0 ]; check "category images are plain Pexels URLs" $? "$N_BADIMG bad"
echo "$CATS" | jq -e '[.[] | select(.handle | IN("sandals","sneakers","boots","sport","accessories","slides","clogs","low-top"))] | length == 0' >/dev/null
check "no footwear demo categories" $?

# -------------------------------------------------------------------- products
list_all "/store/products?fields=id,handle,title,thumbnail,*categories" products 100 "$TMP/products.json"; PRODUCTS=$(cat "$TMP/products.json")
N_PROD=$(echo "$PRODUCTS" | jq length)
[ "$N_PROD" = "$EXPECT_PRODUCTS" ]; check "$EXPECT_PRODUCTS published products" $? "got $N_PROD"
N_NOTHUMB=$(echo "$PRODUCTS" | jq '[.[] | select((.thumbnail // "") == "")] | length')
[ "$N_NOTHUMB" = 0 ]; check "every product has a thumbnail" $? "$N_NOTHUMB without"
echo "$PRODUCTS" | jq -e '[.[] | select(.handle | IN("meridian-clog-slide","apex-pool-slides","vantage-204-runner","cityline-canvas-high-top"))] | length == 0' >/dev/null
check "no demo products" $?

# products per department: map category id -> department via parent chain
for d in $DEPTS; do
  IDS=$(echo "$CATS" | jq -r --arg d "$d" '
    (map({key: .id, value: .}) | from_entries) as $by
    | def root($c): if $c.parent_category_id == null then $c.handle else root($by[$c.parent_category_id]) end;
      [.[] | select(root(.) == $d) | .id] | join(",")')
  COUNT=$(echo "$PRODUCTS" | jq --arg ids "$IDS" '($ids | split(",")) as $i | [.[] | select([.categories[]?.id] | any(. as $c | $i | index($c)))] | length')
  [ "$COUNT" = 10 ]; check "department $d has 10 products" $? "got $COUNT"
done

# ---------------------------------------------------------------------- offers
OFFER_Q="/store/offers?region_id=$REGION_ID&fields=%2Bcalculated_price,%2Binventory_quantity,%2Bin_stock,%2Bseller.name,%2Bproduct.id"
list_all "$OFFER_Q" offers 100 "$TMP/offers.json"; OFFERS=$(cat "$TMP/offers.json")
N_OFFERS=$(echo "$OFFERS" | jq length)
[ "$N_OFFERS" -gt 0 ]; check "store lists offers" $? "got $N_OFFERS (if 0 or stale: POST /admin/index/sync {\"strategy\":\"full\"} then restart the API)"
N_NOPRICE=$(echo "$OFFERS" | jq '[.[] | select(.calculated_price.calculated_amount == null or .calculated_price.currency_code != "gbp")] | length')
[ "$N_NOPRICE" = 0 ]; check "every offer has a GBP calculated_price" $? "$N_NOPRICE without"
N_NOSTOCK=$(echo "$OFFERS" | jq '[.[] | select((.inventory_quantity // 0) <= 0 or .in_stock != true)] | length')
[ "$N_NOSTOCK" = 0 ]; check "every offer has stock" $? "$N_NOSTOCK out of stock (restart the API if the sales-channel cache is stale)"
N_NOOFFER=$(jq -n --slurpfile p "$TMP/products.json" --slurpfile o "$TMP/offers.json" '($o[0] | map(.product_id) | unique) as $have | [$p[0][] | select(.id as $i | $have | index($i) | not)] | length')
[ "$N_NOOFFER" = 0 ]; check "every product has at least one offer" $? "$N_NOOFFER without"
N_MULTI=$(echo "$OFFERS" | jq '[group_by(.product_id)[] | select((map(.seller_id) | unique | length) > 1)] | length')
[ "$N_MULTI" -ge 10 ]; check "products with offers from two shops (compare offers)" $? "got $N_MULTI"

# ----------------------------------------------------------------------- sales
SALE=$(echo "$OFFERS" | jq '[.[] | select(.calculated_price.calculated_price.price_list_type == "sale" and .calculated_price.original_amount > .calculated_price.calculated_amount)]')
N_SALE=$(echo "$SALE" | jq '[.[].product_id] | unique | length')
[ "$N_SALE" -ge 15 ]; check "sale products show original vs reduced price" $? "got $N_SALE products"
N_PCT=$(echo "$SALE" | jq '[.[] | (1 - .calculated_price.calculated_amount / .calculated_price.original_amount) * 100 | select(. < 14.5 or . > 30.5)] | length')
[ "$N_PCT" = 0 ]; check "sale discounts are 15-30%" $? "$N_PCT outside range"

# ---------------------------------------------------------------------- facets
FACETS=$(get "/store/product-attributes?is_filterable=true&limit=50" | jq -r '[.product_attributes[].handle] | sort | join(" ")')
[ "$FACETS" = "color material size" ]; check "filterable attributes are colour, size, material" $? "got: $FACETS"
N_RED=$(get "/store/products?attributes[color]=Red&limit=1&fields=id" | jq '.count // 0')
[ "$N_RED" -gt 0 ]; check "colour filter works (Red)" $? "count $N_RED"
N_LEA=$(get "/store/products?attributes[material]=Leather&limit=1&fields=id" | jq '.count // 0')
[ "$N_LEA" -gt 0 ]; check "material filter works (Leather)" $? "count $N_LEA"
N_S=$(get "/store/products?attributes[size]=M&limit=1&fields=id" | jq '.count // 0')
[ "$N_S" -gt 0 ]; check "size filter works (M)" $? "count $N_S"

# --------------------------------------------------------------------- sellers
list_all "/store/sellers?fields=id,name,handle,description,banner" sellers 50 "$TMP/sellers.json"; SELLERS=$(cat "$TMP/sellers.json")
N_SELL=$(echo "$SELLERS" | jq length)
[ "$N_SELL" = 8 ]; check "8 shops visible, no others" $? "got $N_SELL"
N_DESC=$(echo "$SELLERS" | jq '[.[] | select((.description // "") | endswith("Sample shop for demonstration."))] | length')
[ "$N_DESC" = 8 ]; check "shop descriptions end with 'Sample shop for demonstration.'" $? "got $N_DESC"
echo "$SELLERS" | jq -e '[.[].name | select(IN("Sole Society","Kickz Corner","Trailhead Outfitters"))] | length == 0' >/dev/null
check "no demo sellers" $?
for row in $(echo "$SELLERS" | jq -r '.[] | [.id, (.handle)] | @tsv' | tr '\t' ','); do
  sid="${row%%,*}"; sh="${row##*,}"
  c=$(get "/store/offers?seller_id=$sid&limit=1&fields=id" | jq '.count // 0')
  [ "$c" -gt 0 ]; check "shop $sh has offers" $? "count $c"
done

echo
if [ "$FAILS" = 0 ]; then echo "ALL CHECKS PASSED"; exit 0; else echo "$FAILS CHECK(S) FAILED"; exit 1; fi
