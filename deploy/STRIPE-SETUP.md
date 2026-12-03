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

Log in as root. Every server command in this guide starts with `export PATH=/root/.bun/bin:/usr/bin:$PATH` (on the live server bun is `/usr/bin/bun`).

**API** (`/opt/mercur/marketplace/packages/api/.env`), add:

```
STRIPE_SECRET_KEY=<sk_test_...>
STRIPE_OPERATOR_WEBHOOK_SECRET=<whsec_... of endpoint 1>
STRIPE_SELLERS_WEBHOOK_SECRET=<whsec_... of endpoint 2>
BACKEND_URL=https://api.carsipazar.co.uk
```

Optional now, **required before live money**: `STRIPE_ALERT_EMAIL=<your email>` to get a daily list of failed payouts and shop identity-check alerts (needs email switched on and working, see EMAIL-SETUP.md).

Optional: `STRIPE_AUTO_ONBOARDING=false` (default `true`). With the default, **every** shop gets a Stripe account created automatically within a minute. With `false`, no account is created until a shop itself chooses to start on its Payouts page. Use `false` while the eight sample shops exist (see section 9).

In the same file check that `MERCUR_VENDOR_URL=https://seller.carsipazar.co.uk/seller` (sellers return there after Stripe's forms; Stripe requires https).

**Storefront** (`/opt/mercur/marketplace/apps/storefront/.env`), set:

```
NEXT_PUBLIC_STRIPE_KEY=<pk_test_...>
```

**Admin and seller panels.** The update script rebuilds them only if it knows the API address the panels talk to. Find the address the panels use today:

```bash
export PATH=/root/.bun/bin:/usr/bin:$PATH
grep -oh 'https://[a-z.-]*carsipazar\.co\.uk' /opt/mercur/marketplace/apps/admin/dist/assets/index-*.js | sort | uniq -c
```

Put that address (normally `https://api.carsipazar.co.uk`) in **both** `apps/admin/.env` and `apps/vendor/.env` as:

```
VITE_MERCUR_BACKEND_URL=https://api.carsipazar.co.uk
```

## 5. Apply (commands, in this order)

The order matters. The Stripe connector's capture job looks after **every** authorised payment, including payments made with "manual payment". With Stripe on and manual payment still offered, orders paid manually are marked as captured although no money moved (they show as captured under **Integrations → Stripe → Captures**, and the shop would later be paid out for money that was never taken). So "manual payment" must be removed from the United Kingdom region **before the API first runs with Stripe on**. The script below can do that while the API is still running without Stripe: it only needs the database and the settings file.

```bash
export PATH=/root/.bun/bin:/usr/bin:$PATH
cd /opt/mercur/marketplace/packages/api

# 1) settings are in packages/api/.env (section 4). Create the Stripe tables:
bunx medusa db:migrate

# 2) offer card payment on the United Kingdom region and remove "manual payment".
REMOVE_MANUAL=true bunx medusa exec ./src/scripts/enable-stripe.ts
#    Before changing anything it makes one harmless call to Stripe (reads the balance). If Stripe rejects the key
#    it prints "REFUSED: Stripe rejected the key" and changes nothing, so a mistyped key can never leave the shop
#    with no payment method.
#    It also lists any order paid by manual payment that is still open and refuses (capture or cancel those
#    orders first; on the live site there should be none while checkout is closed). Only if you accept the risk: FORCE=true.
#    On success it prints: ENABLE-STRIPE: United Kingdom now offers: pp_stripe-connector_stripe
#    Running it again is harmless ("already set, nothing changed").

# 3) only now restart the API and rebuild the panels and storefront:
bash /opt/mercur/marketplace/deploy/live-update.sh

# 4) make the storefront forget its cached list of payment methods
rm -rf /opt/mercur/marketplace/apps/storefront/.next/cache/fetch-cache
systemctl restart mercur-storefront
```

Between step 2 and step 3 the running API does not yet know the Stripe provider; checkout is closed (preview mode), so nobody notices. Do step 3 straight after step 2.

The update script stops before restarting anything if only one or two of the three Stripe settings are present (it names the missing ones).

To go back to manual payment only: `DISABLE_STRIPE=true bunx medusa exec ./src/scripts/enable-stripe.ts`, remove the Stripe settings from the file, then step 3 and 4.

Check in the admin panel: **Settings → Stripe** shows the key as set; **Integrations → Stripe** has Settlements, Adjustments, Captures and Jobs.

## 6. Test purchase (test mode)

**Checkout is closed while the site is in preview mode** (the default of the update script). It is closed in two places: the shop pages show "checkout switched off", and the server itself refuses to create a payment or place an order (HTTP 403, "Checkout is switched off: these are sample shops and products."). Nobody can get around it by calling the server directly.

### Testing on the live site without opening it to the public

The private link works once the site has been updated to the version that contains this guide. To switch the access off in a browser, open `https://carsipazar.co.uk/gb?checkout_pass=off` in it.

You keep preview ON. The update script has already created a private pass for you on the server (it never prints it). In words: open your private test link once in your browser, then you can check out while everyone else still sees checkout switched off.

1. On the server read your pass (it is a long random text; keep it to yourself):
   ```bash
   export PATH=/root/.bun/bin:/usr/bin:$PATH
   grep '^CHECKOUT_PASS=' /opt/mercur/marketplace/packages/api/.env
   ```
2. In your own browser open `https://carsipazar.co.uk/gb?checkout_pass=<your pass>` once. The site remembers it in that browser. Do not share the link or post it anywhere.
3. Put items in the bag and check out as in the steps below. Other visitors still see checkout switched off.
4. To take the access away: use a private window, or change `CHECKOUT_PASS` in `packages/api/.env` to a new random value and restart the API (`systemctl restart mercur-api`).

With **live** keys the same link takes real money: use only your own card and refund it afterwards.

### The test purchase itself (test keys, Stripe's test card)

Alternative without the private link: run `PREVIEW=false bash deploy/live-update.sh` for a short test (in test mode no real card can be charged), then switch preview back on with `bash deploy/live-update.sh`.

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

## 9. Switching to LIVE keys (separate checklist, in this order)

Do not skip a line. Tick each one.

1. **Sample shops first.** The connector creates a Stripe account for **every** shop automatically. With live keys that would create live Stripe accounts for the eight fake sample shops. Before you put live keys on the server, either remove or close the eight sample shops (Admin → Sellers; locally their addresses end in `@carsipazar.test`), **or** set `STRIPE_AUTO_ONBOARDING=false` in `packages/api/.env` first (then no account is created until a shop asks for it on its Payouts page). Do this first, then continue.
2. **Email must work, and an alert address must be set.** Both are **required before live money**: email set up and tested (EMAIL-SETUP.md section 5), and `STRIPE_ALERT_EMAIL=<your email>` in `packages/api/.env`. Without them nobody is told about failed payouts or shops whose identity check fails.
3. **Commission.** It is **0%** now. Set your rate first: Admin → Settings → Commissions → edit **Default** (see section 8). It applies to orders placed after the change.
4. In Stripe, **activate your account** (business details, bank account for your own commission) and finish the **Connect platform profile**. Turn **Test mode off**.
5. Create **both webhook endpoints again in live mode** (same URLs, same 5 + 5 events). Test-mode endpoints never receive live events. Note the two new `whsec_...` secrets.
6. **Clear the test payout accounts.** Accounts made with test keys point at test-mode Stripe accounts that live keys cannot reach. The bundled Mercur documentation recommends either starting production on a fresh database or removing those payout accounts so shops onboard again in live mode. For an existing site, with the API still running on the test keys, take a backup, check there are no payouts yet, then clear the accounts (these are Mercur's tables `payout_account`, its `onboarding` rows, and the link table `seller_seller_payout_payout_account`; Mercur marks rows deleted rather than removing them):
   ```bash
   export PATH=/root/.bun/bin:/usr/bin:$PATH
   /usr/local/bin/mercur-backup.sh
   # on the database (psql with the same DATABASE_URL as packages/api/.env):
   select count(*) from payout where deleted_at is null;      -- must be 0; if not, stop and ask your developer
   begin;
   update payout_account set deleted_at = now() where deleted_at is null;
   update onboarding set deleted_at = now() where deleted_at is null;
   update seller_seller_payout_payout_account set deleted_at = now() where deleted_at is null;
   delete from connector_checkpoint where key = 'onboarding';  -- so the onboarding job looks at every shop again
   commit;
   ```
   After this, with `STRIPE_AUTO_ONBOARDING=false` no account exists until a shop starts on its Payouts page; with `true` the connector creates a new live account for every shop within a minute (so only do that after step 1).
7. On the server replace, in `packages/api/.env`: `STRIPE_SECRET_KEY` (now `sk_live_...`), `STRIPE_OPERATOR_WEBHOOK_SECRET`, `STRIPE_SELLERS_WEBHOOK_SECRET`; in `apps/storefront/.env`: `NEXT_PUBLIC_STRIPE_KEY` (now `pk_live_...`). Make sure `MERCUR_VENDOR_URL` and `BACKEND_URL` are https addresses.
8. Run `bash /opt/mercur/marketplace/deploy/live-update.sh` (keep preview ON for now), then step 4 of section 5 (clear the storefront's payment-method cache).
9. **A real seller is onboarded and shows Active** (section 7) before preview is switched off. Orders are only paid out to shops whose Stripe account is active.
10. **Test with real money, still in preview**, using your private link (section 6): one small purchase with your own card, fulfil it, check it is captured, then **refund it from the order in the admin and check the shop's share is reversed too**: in Stripe, the shop's connected account shows a transfer reversal (or, if the shop had not been paid yet, the amount is deducted from its payout instead). If the shop's share is not reversed, do not go live.
11. Only when everything above is ticked: `PREVIEW=false bash /opt/mercur/marketplace/deploy/live-update.sh` opens checkout to the public. In the admin, **Settings → Stripe**: **Last webhook** updates after the first live event.
