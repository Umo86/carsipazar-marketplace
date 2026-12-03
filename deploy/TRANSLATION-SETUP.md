# Switching on automatic translation (AI)

When a shop saves a product (or its shop description), CarsiPazar can translate the text into the other language by itself, so every product reads properly on both the English site (`/gb`) and the Turkish site (`/tr`). Shops write in whichever language they like.

- Shop writes English: the Turkish version is stored on the product and shown on `/tr`.
- Shop writes Turkish: the English version is stored and shown on `/gb`.
- Under a translated product description, the shopper sees a small grey line ("Translated automatically from Turkish" on `/gb`, "İngilizceden otomatik olarak çevrildi" on `/tr`) with a button to read the shop's own text.
- The translation happens **once per change**, in the background, after the shop has saved. A slow or failed AI call never delays or breaks the shop's save. If it fails, a job tries again every 15 minutes (20 items at most per run).
- **What is never touched:** the 110 sample products and 8 sample shops (their Turkish text was checked by a person), and any translated text corrected by hand afterwards.

Until you add a key, nothing changes: no AI is called and the site behaves exactly as it does now.

## 1. Get a key (about 5 minutes)

Pick **one** of the two:

- **Anthropic (Claude)** (default model `claude-haiku-5-5`): go to https://console.anthropic.com, create an account, add a little credit (for example £5) under **Billing**, then **API keys → Create key**. Name it `carsipazar-translate`. The key starts with `sk-ant-`.
- **OpenAI** (default model `gpt-4.1-mini`): go to https://platform.openai.com, create an account, add credit under **Billing**, then **API keys → Create new secret key**. The key starts with `sk-`.

Copy the key once; it is not shown again. Never paste it in a chat, an email or into the code.

## 2. Add it on the server

Log in to the server as root, then open the settings file of the API:

```
export PATH=/root/.bun/bin:/usr/bin:$PATH
nano /opt/mercur/marketplace/packages/api/.env
```

Go to the end of the file (arrow keys) and add these two lines (for Anthropic; replace `your-key-here` with your key, no spaces, no quotes):

```
TRANSLATE_PROVIDER=anthropic
ANTHROPIC_API_KEY=your-key-here
```

For OpenAI instead:

```
TRANSLATE_PROVIDER=openai
OPENAI_API_KEY=your-key-here
```

If a line with the same name is already there (for example an empty `TRANSLATE_PROVIDER=`), fill that one in instead of adding a second one. Save with **Ctrl+O** then **Enter**, and close nano with **Ctrl+X**.

Optional lines (leave them out to use the defaults):

- `TRANSLATE_MODEL=` a different model than the default, for example if the provider renames its models.
- `TRANSLATE_JOB_BATCH=` how many items the catch-up job translates per 15 minutes (default 20).
- `TRANSLATE_DAILY_MAX=` the most AI calls in any 24 hours (default 500). Past that, translations wait for the next day.

Then restart the API:

```
systemctl restart mercur-api
```

To check that it is on, look at the API's start-up log:

```
journalctl -u mercur-api -n 200 --no-pager | grep -i "auto-translation"
```

It shows `auto-translation is ON (provider anthropic, model default)` or `auto-translation is OFF: ...` with the reason. The reason names the missing setting, never its value. `deploy/live-update.sh` also prints a WARNING in its first step if `TRANSLATE_PROVIDER` is set but the matching key is missing (it does not stop).

## 3. Translate what is already there (optional)

New and changed products are translated automatically. To translate products and shops that exist already and have no translation yet (the sample products and shops are skipped; they have human-checked Turkish):

```
export PATH=/root/.bun/bin:/usr/bin:$PATH
cd /opt/mercur/marketplace/packages/api
DRY_RUN=1 bunx medusa exec ./src/scripts/translate-backfill.ts      # lists counts, no AI calls, saves nothing
LIMIT=5 bunx medusa exec ./src/scripts/translate-backfill.ts        # real run, at most 5 (try a few first and read them on the site)
bunx medusa exec ./src/scripts/translate-backfill.ts                # real run, everything that needs it
```

The script prints counts only, never the key. It can be run again at any time; text that is already translated is skipped. It runs next to the live API (it does not stop it).

## 4. How it behaves

- **Text unchanged = no AI call.** The system keeps a fingerprint of the text it translated. Saving a product again (price, stock, photos) costs nothing. Changing the title or description translates again.
- **Corrections by hand are kept.** If someone edits the translated title or description (`title_tr`, `description_tr`, or `title_en`, `description_en` in the product's metadata), that field is not overwritten again, even when the shop later changes its own text, and its grey "translated automatically" line disappears. To get an automatic translation back, delete the corrected text (empty the field); the next save of the product, or the 15-minute job, translates it again.
- **Language switch.** If a shop rewrites a product in the other language, the old translation is removed and the new text is translated the other way.
- **Only the shop's own text is translated.** Brand names, measurements and numbers are kept as they are. The AI is told to add nothing that is not in the shop's text. It also gets the site's fixed Turkish wording for colours, materials and product types.
- **Very long descriptions** (over about 5,000 characters) are not translated (the title still is).
- A **failed** translation writes nothing and is retried by the 15-minute job, with a pause that grows after repeated failures (10 minutes, 30 minutes, 2 hours, then every 6 hours). Until it succeeds, the other language shows the previous translation (or the shop's own text if there was none). A restart of the API forgets the pauses, so after a restart failed items are tried once more.
- **Bounded cost.** At most two AI calls run at the same time, at most 500 per 24 hours (`TRANSLATE_DAILY_MAX`), and each call stops after 20 seconds (one retry for timeouts and provider errors).
- **Safe output.** The answer must be a translation of the same text: an answer that adds HTML tags or links, is far longer than the original, or is not in the expected format is thrown away (and retried later). The shop's text is always treated as text to translate, never as instructions.

## 5. Cost

One AI call per product save **that changes the text** (and one per shop description change). A typical call sends about 2,500 tokens in (mostly the fixed instructions and glossary) and gets about 300 tokens back.

| Model | Published price (per million tokens, in / out) | About per product | 1,000 products |
| --- | --- | --- | --- |
| Anthropic `claude-haiku-5-5` | $0.10 / $0.50 | about 0.03p | about 30p |
| OpenAI `gpt-4.1-mini` | $0.40 / $1.60 | about 0.1p | about £1 |

Prices checked on the providers' model pages on 3 December 2026; they can change, so look at the pricing page before relying on them. Set a monthly spending limit in the provider's billing page (a few pounds is plenty) so a mistake can never cost more.

## 6. Turn it off

Empty the `TRANSLATE_PROVIDER` line in `/opt/mercur/marketplace/packages/api/.env` (with `nano`, as in step 2) and run `systemctl restart mercur-api`. Nothing is called any more. Translations already stored stay and keep showing; note that they are no longer updated, so when a shop changes a product afterwards, the other language keeps showing the translation of the old text. Delete the key in the provider's console if you also want to revoke access.
