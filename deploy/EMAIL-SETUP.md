# Switching on email (Resend)

CarsiPazar sends these emails once email is switched on:

| Email | Who gets it | When |
| --- | --- | --- |
| Order confirmation (one email listing every shop's order) | Shopper | Right after checkout |
| New order | The shop (its shop email address) | Right after checkout, one per shop. It lists the items, the order total before CarsiPazar's commission, the delivery address, and the shopper's name, email address and phone number (the shop needs them to deliver) |
| Your order is on its way | Shopper | When the shop marks the parcel as shipped (with the tracking number when it added one). Not when it only packs the order. If a fulfilment needs no shipment, or is created already marked shipped, it is sent at that moment |
| Tracking details | Shopper | Only if the shop adds a tracking number after the "on its way" email went out |
| Order cancelled | Shopper and the shop | When an order is cancelled |
| Reset your password | Shopper, seller or admin user | When they use "Forgot password" |
| Team invitation | The invited person | When a shop invites someone to its team |
| Your shop is approved | The shop | When you approve a new shop in the admin |

**Language.** Shoppers who used the Turkish site get Turkish emails, and the links in them open the Turkish site (`/tr`). Everyone else gets English, with links to the English site (`/gb`). The email language is the one the storefront stored with the shopper's cart, order or account, so Turkish emails start once the storefront stores the shopper's language (it does after the Turkish storefront release). Until then every shopper gets English. "Forgot password" emails use the language of the request, or else the language stored on the customer's account. Shops get English, unless the shop's record has `metadata.lang` set to `tr` (set by the owner in the admin or by a developer); then that shop gets Turkish.

**If an email fails to send** (for example Resend is down for a few minutes), the system tries again every 10 minutes, up to 3 more times, for 24 hours, and never sends the same email twice. Password-reset and team-invitation emails are not retried (they carry a one-time link; ask for a new one).

Until you add the key, nothing is sent and the site behaves exactly as it does now.

**Safety stop:** if `RESEND_API_KEY` is set but `STOREFRONT_URL`, `MERCUR_VENDOR_URL` or `ADMIN_URL` is missing or points at localhost, email stays OFF (the API prints one warning naming the settings) and the update script stops before restarting anything. Real people never get a link to localhost.

## 1. In Resend (about 15 minutes, plus waiting for DNS)

1. Go to https://resend.com and create an account (use the business email you read every day).
2. Open **Domains** and choose **Add domain**. Type `carsipazar.co.uk`. Pick the region **Ireland (eu-west-1)**.
3. Resend now shows a short list of DNS records (usually 3 or 4): a **TXT** record for DKIM (name like `resend._domainkey`), an **MX** and a **TXT** record for the sending/return path (name like `send`), and sometimes a suggested **TXT** record for DMARC (`_dmarc`). Leave this page open.

Do not change or add a second TXT record starting with v=spf1 on the main domain (@). Resend's records go on the send subdomain and do not clash with it. If Resend ever asks for SPF on the main domain, merge it into the existing record (one v=spf1 … include:… ~all line), never replace it. If a _dmarc record already exists, leave it.

## 2. At Hostinger (DNS)

1. Log in to Hostinger, open **Domains → carsipazar.co.uk → DNS / Nameservers → DNS records**.
2. For each record Resend shows, choose **Add record**, pick the same **Type**, and copy the **Name** and the **Value** exactly as Resend shows them (use Resend's copy buttons). For the MX record also copy the **Priority** (Resend shows 10).
   - Hostinger adds `.carsipazar.co.uk` to the name by itself: type only the first part (for example `resend._domainkey`, `send`).
   - Do not delete or change your existing MX records for your own mailbox. Resend's MX record is on `send`, not on the main domain, so it does not affect your normal email.
   - If Resend suggests a DMARC record and you do not have one yet, add it as shown. If a `_dmarc` record already exists, leave it.
   - Do not touch the SPF record of the main domain (see the note in section 1).
3. Go back to Resend and press **Verify DNS records**. It can take from a few minutes up to a few hours. Wait until the domain shows **Verified**.

## 3. Create the API key (in Resend)

1. Open **API Keys → Create API key**.
2. Name: `carsipazar-live`. Permission: **Sending access**. Domain: `carsipazar.co.uk`.
3. Resend shows the key once (it starts with `re_`). Keep the page open; you will type it on the server in the next step. Do not paste it into chats, emails or documents.

## 4. On the server

Log in to the server as root. Open the API settings file:

```bash
export PATH=/root/.bun/bin:/usr/bin:$PATH
nano /opt/mercur/marketplace/packages/api/.env
```

Add these lines at the end (type the values yourself; the key is the one from step 3):

```
RESEND_API_KEY=<your re_ key>
EMAIL_FROM=CarsiPazar <orders@carsipazar.co.uk>
EMAIL_REPLY_TO=<the inbox where you want replies, e.g. hello@carsipazar.co.uk>
STOREFRONT_URL=https://carsipazar.co.uk
ADMIN_URL=https://admin.carsipazar.co.uk/dashboard
```

Check that `MERCUR_VENDOR_URL` in the same file is the seller panel address, `https://seller.carsipazar.co.uk/seller` (the links in shop emails use it). Do **not** add `EMAIL_DRY_RUN_DIR` on the server.

Save (Ctrl+O, Enter, Ctrl+X). Then switch on "Forgot password" on the shop site:

```bash
export PATH=/root/.bun/bin:/usr/bin:$PATH
nano /opt/mercur/marketplace/apps/storefront/.env
```

Set (or add) this line:

```
NEXT_PUBLIC_EMAIL_ENABLED=true
```

Save, then run the normal update (it restarts the API and rebuilds the storefront):

```bash
export PATH=/root/.bun/bin:/usr/bin:$PATH
bash /opt/mercur/marketplace/deploy/live-update.sh
```

(If you only changed the API settings and not the storefront, `systemctl restart mercur-api` is enough.)

## 5. Send a test

1. On https://carsipazar.co.uk choose **Log in → Forgot password**, and enter the email of a shopper account you own.
2. Within a minute you should get "Reset your CarsiPazar password". The link works once, for 15 minutes. Set a new password and log in with it.
3. In Resend, **Emails** shows every message and whether it was delivered.

If nothing arrives: check spam; check that the domain shows **Verified** in Resend; then on the server run

```bash
export PATH=/root/.bun/bin:/usr/bin:$PATH
journalctl -u mercur-api --since "15 min ago" | grep "\[email\]"
```

A line `[email] ... was not sent: ...` gives Resend's reason (it never shows the key or the email text).

## Switching email off again

Remove the `RESEND_API_KEY` line from `packages/api/.env`, set `NEXT_PUBLIC_EMAIL_ENABLED=` (empty) in `apps/storefront/.env`, and run the update script again.
