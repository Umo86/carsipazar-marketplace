# Switching on card payments (Stripe)

CarsiPazar uses Mercur's Stripe connector ("Stripe Connect"):

- The shopper pays **once** for the whole bag, even when it holds items from several shops.
- At checkout the card is only **authorised** (the money is reserved, not taken).
- The money is **taken** (captured) once every shop in that purchase has fulfilled or cancelled its part. Cancelled parts are never charged. If a shop has not acted after about 6 days, the rest is captured anyway before the 7-day authorisation runs out.
- Each shop's share (its order total minus your commission) is then sent to the shop's own Stripe account, and once a night Stripe pays each shop's balance into its bank.

Until all three Stripe settings are on the server, Stripe stays completely off and the site works exactly as now.

Never paste a Stripe key or signing secret into a chat, an email or a document. You type them yourself, on the server only.

## 1. Stripe account (start in TEST mode)

1. Create or log in to your account at https://dashboard.stripe.com. Make sure the account country is the **United Kingdom**.
2. Keep the **Test mode** switch (top right) **on** for everything in sections 1 to 6.
3. Open **Settings → Connect** (or **Connect** in the menu) and choose **Get started**. When asked:
   - account type for your sellers: **Express**;
   - who pays fees/losses: Stripe's suggested platform settings are fine to start;
   - fill in the **platform profile** (what CarsiPazar is, that shops sell clothing, home, beauty and jewellery to consumers).
4. Under **Settings → Connect → Branding** add the name CarsiPazar and your logo/colour, so sellers recognise the onboarding pages.

## 2. The two webhooks (Stripe dashboard, test mode)

Open **Developers → Webhooks → Add endpoint** and create these two endpoints.

**Endpoint 1, payments (listens to "Your account")**

- URL: `https://api.carsipazar.co.uk/hooks/payment/pp_stripe-connector_stripe`
- Listen to: **Events on your account**
- Events (tick exactly these 5):
  `payment_intent.succeeded`, `payment_intent.amount_capturable_updated`, `payment_intent.payment_failed`, `payment_intent.canceled`, `charge.refunded`
- After saving, open the endpoint and **Reveal** the **Signing secret** (`whsec_...`). This is `STRIPE_OPERATOR_WEBHOOK_SECRET`.

**Endpoint 2, sellers (listens to "Connected accounts")**

- URL: `https://api.carsipazar.co.uk/hooks/payout`
- Listen to: **Events on Connected accounts**
- Events (tick exactly these 5):
  `account.updated`, `payout.paid`, `payout.failed`, `payout.canceled`, `payout.updated`
- Its signing secret is `STRIPE_SELLERS_WEBHOOK_SECRET`.

(If your API is reached at a different address than `https://api.carsipazar.co.uk`, use that address. After Stripe is on, **Settings → Stripe** in the admin panel prints both URLs for you.)

## 3. Keys you need from Stripe (test mode)

**Developers → API keys**:

- **Secret key** `sk_test_...` → `STRIPE_SECRET_KEY` (server only).
- **Publishable key** `pk_test_...` → `NEXT_PUBLIC_STRIPE_KEY` (storefront; this one is public by design).

## 4. Settings on the server

Log in as root.

**API** (`/opt/mercur/marketplace/packages/api/.env`), add:

```
STRIPE_SECRET_KEY=<sk_test_...>
STRIPE_OPERATOR_WEBHOOK_SECRET=<whsec_... of endpoint 1>
STRIPE_SELLERS_WEBHOOK_SECRET=<whsec_... of endpoint 2>
BACKEND_URL=https://api.carsipazar.co.uk
```

Optional: `STRIPE_ALERT_EMAIL=<your email>` to get a daily list of failed payouts (needs email switched on, see EMAIL-SETUP.md).

In the same file check that `MERCUR_VENDOR_URL=https://seller.carsipazar.co.uk/seller` (sellers return there after Stripe's forms; Stripe requires https).

**Storefront** (`/opt/mercur/marketplace/apps/storefront/.env`), set:

```
NEXT_PUBLIC_STRIPE_KEY=<pk_test_...>
```

**Admin and seller panels.** The update script rebuilds them only if it knows the API address the panels talk to. Find the address the panels use today:

```bash
grep -oh 'https://[a-z.-]*carsipazar\.co\.uk' /opt/mercur/marketplace/apps/admin/dist/assets/index-*.js | sort | uniq -c
```

Put that address (normally `https://api.carsipazar.co.uk`) in **both** `apps/admin/.env` and `apps/vendor/.env` as:

```
VITE_MERCUR_BACKEND_URL=https://api.carsipazar.co.uk
```

## 5. Apply (commands, in this order)

```bash
# 1) install, migrate (creates the Stripe tables), restart the API, rebuild both panels and the storefront
bash /opt/mercur/marketplace/deploy/live-update.sh

# 2) offer card payment on the United Kingdom region and remove "manual payment"
cd /opt/mercur/marketplace/packages/api
REMOVE_MANUAL=true bunx medusa exec ./src/scripts/enable-stripe.ts
#    It prints what the region offers afterwards, e.g.:
#    ENABLE-STRIPE: United Kingdom now offers: pp_stripe-connector_stripe
#    Running it again is harmless ("already set, nothing changed").

# 3) make the storefront forget its cached list of payment methods
rm -rf /opt/mercur/marketplace/apps/storefront/.next/cache/fetch-cache
systemctl restart mercur-storefront
```

Why remove manual payment: with Stripe on, the connector's capture job looks after every authorised payment, including ones made with "manual payment", and it can only capture Stripe payments. Keeping both methods would leave manual-payment orders failing to capture (no money moves, but they show as failed under **Integrations → Stripe → Captures**).

To go back to manual payment only: `DISABLE_STRIPE=true bunx medusa exec ./src/scripts/enable-stripe.ts`, then step 3 above.

Check in the admin panel: **Settings → Stripe** shows the key as set; **Integrations → Stripe** has Settlements, Adjustments, Captures and Jobs.

## 6. Test purchase (test mode)

Placing orders is switched off while the site is in preview mode (the update script keeps preview on unless you run it as `PREVIEW=false bash deploy/live-update.sh`). In test mode no real card can be charged, so a short test with preview off is safe; switch preview back on afterwards (`bash deploy/live-update.sh`).

1. Put items from **two different shops** in the bag and check out.
2. At **Payment** choose **Card payment**, continue, and on the review step enter Stripe's test card `4242 4242 4242 4242`, any future expiry date, any 3-digit CVC.
3. Place the order. In Stripe (test mode) **Payments** shows one payment, status **Uncaptured**.
4. In the admin panel **Integrations → Stripe → Captures** the purchase shows **Awaiting orders**.
5. Fulfil both shop orders (seller panel or admin). On the next capture run (within 5 minutes) it changes to **Captured**, and the payment in Stripe becomes **Succeeded**. A shop is only paid once its Stripe account is active (section 7).
6. Card declined test: card `4000 0000 0000 0002` shows a readable error and no order is created.

## 7. How a seller gets paid

1. Within a minute of Stripe being switched on, every shop gets a Stripe Express account automatically.
2. The seller logs in to the seller panel, opens **Payouts** and chooses **Continue onboarding**. Stripe's own pages ask for identity and bank details. (In test mode Stripe lets you use test data: phone `000 000 0000`, SMS code `000000`, sort code `10-88-00`, account `00012345`.)
3. Stripe sends the seller back to **Integrations → Stripe** in the seller panel. A few seconds later the account shows **Active**.
4. From then on, each fulfilled and captured order is transferred to the seller's Stripe balance, and the nightly settlement (01:03 UK/UTC) pays it to their bank. Sellers see their settlements on the same page; **Manage payout details** opens their Stripe dashboard.

## 8. Commission and payout rules (decide before going live)

What is set now:

| What | Current value | Where to change it |
| --- | --- | --- |
| Your commission | **0%** (Mercur's built-in "Default" rate). Shops receive their whole order total. Shipping is not commissioned. | Admin panel **Settings → Commissions**: edit the **Default** rate (e.g. 10%), tick "include shipping" if you also want commission on delivery. Add separate rates per shop or category if needed. Applies to orders placed after the change. |
| When the card is charged | When every shop in the purchase has **fulfilled** (or cancelled) its order, checked every 5 minutes; at the latest ~6 days after checkout (7-day authorisation minus 24h safety). | `packages/api/medusa-config.ts`, plugin options `capture.*` and `transfers.requiredFulfillmentStatus` (ask your developer). |
| When a shop's share is sent to its Stripe account | Right after capture, for each fulfilled order, once the shop's account is active. | `transfers.requiredFulfillmentStatus` (`fulfilled` now; `shipped` or `delivered` pays later). |
| When the shop's bank is paid | Nightly at 01:03 UTC, one bank payout per shop with everything since the last one (`settlements.mode: plugin`, `manualPayouts: true`). | `settlements` options in `medusa-config.ts`. `manualPayouts` only affects accounts created after the change. |
| Refunds | Made from the order in the admin. Before the shop was paid: deducted from its payout. After: taken back from the shop's Stripe balance. | — |

Stripe's own processing fee is charged to the platform (you), on the full payment.

## 9. Switching to LIVE keys (separate checklist)

1. In Stripe, **activate your account** (business details, bank account for your own commission) and finish the **Connect platform profile**. Turn **Test mode off**.
2. Create **both webhook endpoints again in live mode** (same URLs, same 5 + 5 events). Test-mode endpoints never receive live events. Note the two new `whsec_...` secrets.
3. On the server replace, in `packages/api/.env`: `STRIPE_SECRET_KEY` (now `sk_live_...`), `STRIPE_OPERATOR_WEBHOOK_SECRET`, `STRIPE_SELLERS_WEBHOOK_SECRET`; in `apps/storefront/.env`: `NEXT_PUBLIC_STRIPE_KEY` (now `pk_live_...`).
4. Sellers' **test** Stripe accounts do not exist in live mode. Before going live, ask your developer to remove the test payout accounts (or start from a fresh database) so every shop onboards again with real details.
5. Make sure `MERCUR_VENDOR_URL` and `BACKEND_URL` are https addresses.
6. Decide your commission (section 8) and set it in **Settings → Commissions**.
7. Run `bash /opt/mercur/marketplace/deploy/live-update.sh` (add `PREVIEW=false` only when you are ready to take real orders), then step 3 of section 5 (clear the storefront's payment-method cache).
8. In the admin, **Settings → Stripe**: **Last webhook** updates after the first live event. Make one small real purchase with your own card, fulfil it, check it is captured, then refund it.
