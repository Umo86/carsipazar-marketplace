# Switching on card payments (Stripe)

CarsiPazar uses Mercur's Stripe connector ("Stripe Connect"). In plain words, this is how the money moves:

1. **The shopper pays once** for the whole bag, even when it holds items from several shops. The card is charged **at checkout** and the money lands in **your** (the platform's) Stripe balance.
2. **The money stays with you until the shop has sent the order.** Nothing goes to a shop before it has dispatched (fulfilled) its order.
3. **When a shop fulfils its order**, Stripe is told to send that shop's share to the shop's own Stripe account: the order total **minus your commission**. You keep the commission. (This is "separate charges and transfers": one charge, then one transfer per shop. Your commission is simply the part that is not transferred.)
4. **Once a night** Stripe pays each shop's balance into its bank account.
5. **A shop that has not finished Stripe onboarding is not paid yet.** Its money waits, safely, and is sent automatically on the next run (about every 5 minutes) after the shop's account is ready.
6. **Cancellations and refunds:**
   - Cancelled or refunded **before** the shop was paid: the shopper gets the money back from your balance. The shop was never sent anything, so there is nothing to take back. Only the cancelled shop's part is refunded; the other shops in the same purchase are unaffected.
   - Refunded **after** the shop was paid: the shopper is refunded, and the shop's part of that refund (the refund minus your share of commission on it) is **taken back from the shop's Stripe balance** (a "transfer reversal").
   - A cancelled shop order is never paid out.
7. **If a shop never ships**, nothing is paid to it. After `STRIPE_UNFULFILLED_ALERT_DAYS` days (default 14) you get an email listing the order so you can chase the shop or cancel the order (which refunds the shopper). Nothing is moved automatically.
8. **Shops are asked for less at sign-up.** They are set up only to **receive** transfers from you; they never take card payments themselves, so Stripe asks them for fewer details.

Until all three Stripe settings are on the server, Stripe stays completely off and the site works exactly as now.

Never paste a Stripe key or signing secret into a chat, an email or a document. You type them yourself, on the server only.

## 1. Stripe account (start in TEST mode)

1. Create or log in to your account at https://dashboard.stripe.com. Make sure the account country is the **United Kingdom**.
2. Keep the **Test mode** switch (top right) **on** for everything in sections 1 to 6.
3. Open **Connect** in the menu and choose **Get started**. Answer as follows (the wording on Stripe's screens changes from time to time; the meaning is what matters):
   - **Platform profile / what kind of platform:** choose **Marketplace** (shops sell their own goods to shoppers). Describe CarsiPazar and what it sells (clothing, home, beauty and jewellery to consumers).
   - **Who is responsible for losses (refunds, chargebacks, negative balances):** accept that **the platform (you) is liable**. Stripe shows this as "platform-owned loss liability". CarsiPazar is built on this setting; the shops are created so that you, not the shop, carry the loss.
   - **Dashboard for shops:** **Express**.
4. Open **Settings → Connect → Branding** (or Settings → Branding): upload the CarsiPazar **logo** and set the brand colour to **#B40E29**, so shops recognise the onboarding pages.
5. Open **Radar** (Stripe's fraud tool) and check it is **on by default** for payments (it is on in a normal new account; do not turn the standard rules off).

## 2. The two webhooks (Stripe dashboard, test mode)

Open **Developers → Webhooks → Add endpoint** and create these two endpoints.

**Endpoint 1, payments (listens to "Your account")**

- URL: `https://api.carsipazar.co.uk/hooks/payment/pp_stripe-connector_stripe`
- Listen to: **Events on your account**
- Events (tick exactly these 5):
  `payment_intent.succeeded`, `payment_intent.amount_capturable_updated`, `payment_intent.payment_failed`, `payment_intent.canceled`, `charge.refunded`
- With the card charged at checkout, the events that matter are `payment_intent.succeeded` (payment confirmed), `payment_intent.payment_failed` and `payment_intent.canceled`. `payment_intent.amount_capturable_updated` and `charge.refunded` are no longer needed (the first only happens when a card is held, not charged; the second is ignored by the code) but are harmless, and Mercur's own **Settings → Stripe** page lists the same five, so tick all five.
- After saving, open the endpoint and **Reveal** the **Signing secret** (`whsec_...`). This is `STRIPE_OPERATOR_WEBHOOK_SECRET`.

**Endpoint 2, sellers (listens to "Connected accounts")**

- URL: `https://api.carsipazar.co.uk/hooks/payout`
- Listen to: **Events on Connected accounts**
- Events (tick exactly these 5):
  `account.updated`, `payout.paid`, `payout.failed`, `payout.canceled`, `payout.updated`
- `account.updated` tells the site when a shop finishes onboarding or is restricted; the four `payout.*` events report each shop's nightly bank payout (paid, failed, cancelled, updated).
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

`STRIPE_ALERT_EMAIL=<your email>` is optional now but **required before live money**. It receives (a) a daily list of failed payouts and shop identity-check alerts, and (b) a daily email listing **paid orders a shop has not dispatched** after `STRIPE_UNFULFILLED_ALERT_DAYS` days (default 14; leave it out for 14, or set a whole number such as `10`), and (c) a daily email if a shopper's card was **charged but no order was created** (rare: for example the last item sold out at the same second). That one needs action: find the payment in Stripe (**Payments**, search the `pi_...` id in the email) and refund it there. It needs email switched on and working, see EMAIL-SETUP.md. These alerts never move money.

The settings above are the whole list for the API: `STRIPE_SECRET_KEY`, `STRIPE_OPERATOR_WEBHOOK_SECRET`, `STRIPE_SELLERS_WEBHOOK_SECRET`, `BACKEND_URL`, `STRIPE_ALERT_EMAIL`. (The storefront needs one more, see below.) If you set only some of the three Stripe ones, Stripe stays off and the server log says which is missing.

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
3. Place the order. In Stripe (test mode) **Payments** shows one payment, status **Succeeded** (the card is charged at once). The money sits in your platform balance.
4. In the admin panel **Integrations → Stripe → Captures** the purchase is already **Captured**. Under **Integrations → Stripe → Settlements** nothing has been sent to either shop yet.
5. Fulfil **one** of the two shop orders (seller panel or admin). Within about 5 minutes Stripe (test mode, **Connect → Transfers**) shows **one** transfer to that shop, for the order total minus commission. The second shop (not fulfilled) gets nothing.
6. Decline test: card `4000 0000 0000 9995` shows a readable "declined" error and no order is created. 3-D Secure test: card `4000 0025 0000 3155` opens Stripe's authentication pop-up; press **Complete**, and the order goes through.
7. Refund tests (do both): refund the second shop's (unfulfilled) order, or cancel it, from the admin: **Payments** shows a partial refund and **no transfer** exists for that shop. Then refund part of the first shop's order: Stripe shows the refund **and** a **transfer reversal** on that shop's connected account.

## 7. How a seller gets paid

1. Within a minute of Stripe being switched on, every shop gets a Stripe Express account automatically. It is created to **receive transfers only** (no card payments), so Stripe asks the shop for less than a full "take payments" account.
2. The seller logs in to the seller panel, opens **Payouts** and chooses **Continue onboarding**. Stripe's own pages ask for identity and bank details. (In test mode Stripe lets you use test data: phone `000 000 0000`, SMS code `000000`, sort code `10-88-00`, account `00012345`.)
3. Stripe sends the seller back to **Integrations → Stripe** in the seller panel. A few seconds later the account shows **Active**. "Active" here means Stripe has switched on the shop's **transfers** ability. That is the only thing the site checks.
4. Before **every** transfer the site asks Stripe for the shop's account again and sends the money only if transfers are active. If not, nothing is sent, the payout shows "failed" in the admin, and it is tried again on the next run. Nothing is lost.
5. From then on, each fulfilled order is transferred to the seller's Stripe balance, and the nightly settlement (01:03 UK/UTC) pays it to their bank. Sellers see their settlements on the same page; **Manage payout details** opens their Stripe dashboard.

## 8. Commission and payout rules (decide before going live)

What is set now:

| What | Current value | Where to change it |
| --- | --- | --- |
| Your commission | **0%** (Mercur's built-in "Default" rate). Shops receive their whole order total. Shipping is not commissioned. | Admin panel **Settings → Commissions**: edit the **Default** rate (e.g. 10%), tick "include shipping" if you also want commission on delivery. Add separate rates per shop or category if needed. Applies to orders placed after the change. |
| When the card is charged | **At checkout**, in full, for the whole bag. (The old "hold the card until the shops ship" mode is off. Mercur's 5-minute capture job and its ~6-day safety capture still exist but find nothing to do, because the payment is already captured.) | Code: `packages/api/src/modules/stripe-payment/service.ts` (ask your developer). |
| When a shop's share is sent to its Stripe account | When the shop's order is **fulfilled** and its account can receive transfers, checked every 5 minutes. Never for a cancelled order. | `transfers.requiredFulfillmentStatus` in `medusa-config.ts` (`fulfilled` now; `shipped` or `delivered` pays later). |
| When the shop's bank is paid | Nightly at 01:03 UTC, one bank payout per shop with everything since the last one (`settlements.mode: plugin`, `manualPayouts: true`). | `settlements` options in `medusa-config.ts`. `manualPayouts` only affects accounts created after the change. |
| Refunds | Made from the order in the admin. Before the shop was paid: the shopper is refunded from your balance and the shop is simply never sent that part. After: the shopper is refunded and the shop's part is taken back from the shop's Stripe balance. | — |

Stripe's own processing fee is charged to the platform (you), on the full payment. **With the commission at 0% you lose that fee on every sale** (the shop is sent the whole order total), so set a commission before live money. Stripe does not give the fee back when you refund.

Three rules to give to every shop, and to follow yourself:

- **Send the whole order in one go.** If a shop marks only part of an order as fulfilled **and shipped**, Mercur treats the order as done and sends the shop its **whole** share. If a shop cannot send an item, it (or you) must **cancel that item before shipping** the rest; otherwise you have to refund the shopper later and take the money back from the shop.
- **Disputes (chargebacks):** nothing happens automatically. Stripe takes the disputed amount plus a dispute fee from **your** balance (you carry the loss). If the shop is at fault, open **Connect → Transfers** in Stripe, find the order's transfer and **reverse** it (all or part). Answer the dispute in Stripe (**Payments → Disputes**) with the order and tracking details.
- **Refunds after a shop was paid** are taken back from the shop's Stripe balance. If the shop's balance is too low, Stripe may leave it negative, and you are liable for it.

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

## 10. Test-mode checklist (tick every line before live keys)

Do these in **test mode** with test keys. Tick each line only after you have seen the result in the Stripe dashboard.

**Cards** (any future expiry, any 3-digit CVC):

- [ ] `4242 4242 4242 4242`: order goes through. Stripe **Payments** shows **Succeeded** straight away (not "Uncaptured").
- [ ] `4000 0025 0000 3155` (asks for 3-D Secure): the authentication pop-up appears; after **Complete** the order goes through. After **Fail**, no order is created.
- [ ] `4000 0000 0000 9995` (declined, insufficient funds): a readable error, no order, no charge.

**A test shop (onboarding):**

- [ ] Create or open a test shop, log in to the seller panel, **Payouts → Continue onboarding**, and finish Stripe's forms with the test data in section 7.
- [ ] The shop shows **Active** in the seller panel. In Stripe (**Connect → Connected accounts**) the account lists **Transfers** as the only requested ability and **no** card payments.
- [ ] A shop that has **not** finished onboarding: fulfil its order. In Stripe **Connect → Transfers** there is **no** transfer yet; the order's payout shows "on hold" or "failed" in the admin. Finish onboarding, wait about 5 minutes: the transfer appears, once.

**Money movements:**

- [ ] Two-shop purchase; fulfil one order only: exactly one transfer, for the order total minus commission. Set the commission to 10% first so the difference is visible.
- [ ] The transfer is linked to the original charge (in the transfer's details, **Source transaction** is the shopper's charge).
- [ ] Cancel the second (unfulfilled) order: the shopper is refunded for that shop's part only; **no** transfer or reversal exists for that shop.
- [ ] Refund part of the first (already paid) order: a refund **and** a transfer reversal on the shop's account; the reversal is the refund minus your commission share.
- [ ] Double-payment guard: in Stripe, open one shop transfer and check its **metadata** has `payout_id` (the site checks this before every transfer so the same order is never paid twice).
- [ ] Leave one paid order unfulfilled and set `STRIPE_UNFULFILLED_ALERT_DAYS=1` on a test server: the next morning (about 07:17 UTC) the alert email arrives. Nothing is transferred.

**Two things I could not check without a Stripe account (please confirm in the dashboard):**

- [ ] That the site's webhook endpoint shows **Succeeded** deliveries after a test payment (Developers → Webhooks → the endpoint → recent deliveries).
- [ ] That a shop created by this setup (transfers only) can be sent a transfer in the UK. If Stripe refuses the combination, the order's payout will show "failed" with Stripe's reason; send that message to your developer.

## 11. HMRC digital platform reporting (UK sellers)

UK platforms may have to collect and report information about the shops that sell through them (name, address, tax numbers, and for individuals the date of birth) and the amounts paid to each shop. **This guide does not tell you whether, or what, CarsiPazar must report.** Please **confirm the exact HMRC requirements, deadlines, thresholds and file format with your accountant** before relying on this.

To help, the site can produce a spreadsheet (CSV) with one row per shop: name, legal name, business type, address, company or VAT/tax number, date of birth, Stripe account id, number of sales, total sales value, your commission, per-quarter figures, and a **missing_fields** column listing what is still needed for that shop.

```bash
export PATH=/root/.bun/bin:/usr/bin:$PATH
cd /opt/mercur/marketplace/packages/api
YEAR=2026 bunx medusa exec ./src/scripts/hmrc-platform-report.ts
```

- The file `hmrc-platform-report-2026.csv` appears in `packages/api` (it is not committed anywhere). It contains personal data: keep it private and delete it when your accountant has it.
- It works from the shops' sales on the site. If `STRIPE_SECRET_KEY` is on the server it also reads each shop's legal name, address and date of birth from Stripe; **without Stripe keys it still gives the sales columns and shows "unavailable" for the identity columns**.
- "Total sales value" counts the orders that were paid out to the shop in that year, before your commission. Treat all figures as a starting point for your accountant, not as a filing.
