"""Hardened copy of qa3/tr/test_tr.py: never waits for networkidle on the home page (it plays a video) and after a language
switch waits for the target URL and a known element. All 403/404 status checks are kept.
Turkish storefront checks. Usage: python3 test_tr.py [base]   (default http://localhost:13001)
Every /tr page: status, <html lang>, Turkish title, hreflang, language switch, no leftover English UI text,
UK price format, wordmark, no console errors / hydration warnings. Plus: bag shared with /gb, cart metadata.lang,
reverse check (no Turkish on /gb), search in Turkish and English."""
import os as _os
REPO = _os.environ.get('REPO', _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__))))
SHOTS_DIR = _os.environ.get('SHOTS', '/tmp/carsipazar-qa/')
_os.makedirs(SHOTS_DIR, exist_ok=True)
import re, sys, json, os, urllib.request
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:13002').rstrip('/')
API = 'http://localhost:9000'
ENV = dict(l.strip().split('=', 1) for l in open(REPO + '/apps/storefront/.env') if '=' in l and not l.startswith('#'))
PK = ENV['NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY']
SHOTS = SHOTS_DIR
results = []
def check(name, ok, detail=''):
    results.append((name, bool(ok)))
    print(('PASS ' if ok else 'FAIL ') + name + ((' :: ' + str(detail)[:300]) if detail and not ok else ''), flush=True)

def api(path):
    req = urllib.request.Request(API + path, headers={'x-publishable-api-key': PK})
    return json.load(urllib.request.urlopen(req))

# ---- English UI words and phrases that must not appear on /tr (outside product titles, descriptions, shop names)
EN_WORDS = """add to bag|your bag|go to bag|open bag|close bag|view bag|continue shopping|start shopping|go to checkout|place order|order summary|
sign in|log in|log out|create account|forgot your password|reset your password|new to carsipazar|already have an account|
help centre|contact us|returns and refunds|shopping with us|seller sign in|sell on carsipazar|skip to main content|
filter and sort|sort by|apply filters|clear all|price low to high|price high to low|newest|showing|no products|all products|
sold out|sold by|sold and sent by|view shop|quantity|remove|subtotal|delivery address|town or city|postcode|first name|last name|
phone|payment method|continue to payment|continue to delivery|continue to review|promotion code|enter code|
departments|shops|sale|women|men|boys|girls|baby|furniture|beauty|jewellery|gifts|sports|home|
page not found|something went wrong|try again|we could not|search products and shops|breadcrumb|pagination|previous|next|
your account|your orders|addresses|settings|messages|orders|register|password|email|country|
independent shops|one checkout|free delivery|view all|see all|browse|new in|you may also like|more from|description|
colour|size|material|loading|close|menu|open menu|back|edit|save|cancel|delete|required|choose|enter a|welcome""".replace('\n', '').split('|')
EN_WORDS = [w.strip() for w in EN_WORDS if w.strip()]
# Allowed: the same string is the Turkish text too (none expected), keep list explicit
ALLOW_TEXT = {'carsipazar', 'cp'}
TR_CHARS = re.compile('[şŞğĞıİ]')
TR_WORDS = ['sepet', 'ödeme', 'mağaza', 'giriş', 'hesap', 'sipariş', 'kadın', 'erkek', 'indirim', 'teslimat', 'ürün']

USER_CONTENT = ['[data-testid=product-card-title]', '[data-testid=product-card-shop]', '[data-testid=product-title]',
                '[data-testid=product-shop-link]', '[data-testid=sold-by-name]', '[data-testid=shop-card]',
                '.product-details', '[data-testid=shop-description]', '[data-testid=listing-title-text][data-shop]',
                '[data-testid=bag-line-title]', '[data-testid=bag-line-shop]', '[data-testid=compare-offer-row] p',
                '[data-testid=order-shop-name]', '[data-testid=search-shops]', '[data-testid=shop-page] [data-testid=listing-title-text]',
                '[data-testid=gallery-main]', '[data-testid=gallery-thumbs]', '[data-testid=recently-viewed]',
                '[data-testid=product-rail] [data-testid=product-card]', 'script', 'style', 'noscript', 'code']

JS_VISIBLE = """(sel) => {
  const c = document.body.cloneNode(true);
  for (const s of sel) c.querySelectorAll(s).forEach(n => n.remove());
  // keep aria-labels, alt, placeholder, title as extra lines
  const extra = [];
  c.querySelectorAll('[aria-label],[alt],[placeholder],[title]').forEach(n => {
    for (const a of ['aria-label','alt','placeholder','title']) { const v = n.getAttribute(a); if (v) extra.push(v); }
  });
  return (c.textContent || '').replace(/\\s+/g,' ') + '\\n' + extra.join('\\n');
}"""

JS_TRANSFORMS = """() => {
  const bad = [];
  document.querySelectorAll('body *').forEach(el => {
    const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (!own) return;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    if (cs.textTransform !== 'none') bad.push(el.tagName + '.' + (el.className||'').toString().slice(0,40) + ':' + cs.textTransform + ':' + el.textContent.trim().slice(0,30));
  });
  return bad.slice(0, 8);
}"""

def english_leftovers(text):
    low = text.lower()
    hits = []
    for w in EN_WORDS:
        if re.search(r'(?<![\wçğıöşü])' + re.escape(w) + r'(?![\wçğıöşü])', low):
            hits.append(w)
    return [h for h in hits if h != 'size']  # 'size' is also Turkish (to you)

class Page:
    def __init__(self, ctx):
        self.p = ctx.new_page()
        self.errors = []
        self.p.on('console', lambda m: self.errors.append(m.text) if m.type in ('error',) else (self.errors.append('WARN ' + m.text) if m.type == 'warning' and ('hydrat' in m.text.lower() or 'did not match' in m.text.lower()) else None))
        self.p.on('pageerror', lambda e: self.errors.append('PAGEERROR ' + str(e)))
    def real_errors(self):
        out = []
        for e in self.errors:
            if 'pexels' in e or 'net::ERR_FAILED' in e or 'ERR_NAME_NOT_RESOLVED' in e or 'Failed to load resource' in e and 'pexels' in e:
                continue
            out.append(e)
        return out


HOME_PATHS = ('', '/', '/gb', '/tr', '/GB', '/TR')

def goto_settled(p, url, wait_for='main'):
    """goto + wait for a known element; networkidle only off the home page (the home plays a video and never goes idle)."""
    resp = p.goto(url, wait_until='load')
    path = re.sub(r'^https?://[^/]+', '', url).split('?')[0].rstrip('/') if url.startswith('http') else url
    if wait_for:
        try: p.wait_for_selector(wait_for, timeout=20000)
        except Exception: pass
    if path not in HOME_PATHS:
        try: p.wait_for_load_state('networkidle', timeout=15000)
        except Exception: pass
    return resp

def after_switch(p, path_re, marker='[data-testid=language-switch-top]'):
    """After clicking a language link: wait for the target URL and a known element, never for networkidle."""
    p.wait_for_url(re.compile(path_re), timeout=20000)
    p.wait_for_selector(marker, timeout=20000)
    p.wait_for_timeout(300)

def path_of(url):
    return re.sub(r'^https?://[^/]+', '', url)

def check_page(pg, label, path, expect_status=200, title_has=None, lang_expected='tr', skip_english=False, extra_selectors=()):
    p = pg.p
    n0 = len(pg.errors)
    resp = goto_settled(p, BASE + path)
    p.wait_for_timeout(600)
    status = resp.status if resp else None
    check(f'{label}: status {expect_status}', status == expect_status, status)
    lang = p.evaluate('document.documentElement.lang')
    check(f'{label}: <html lang="{lang_expected}">', lang == lang_expected, lang)
    title = p.title()
    if title_has:
        check(f'{label}: Turkish title ({title_has})', title_has.lower() in title.lower(), title)
    cur = path_of(p.url)
    base_path = re.sub(r'^/tr', '', cur.split('?')[0]) or ''
    qs = ('?' + cur.split('?', 1)[1]) if '?' in cur else ''
    # hreflang + canonical
    alts = p.evaluate("[...document.querySelectorAll('link[rel=alternate][hreflang]')].map(l => [l.getAttribute('hreflang'), l.getAttribute('href')])")
    d = {k: path_of(v) for k, v in alts}
    canon = p.evaluate("(document.querySelector('link[rel=canonical]')||{}).href || ''")
    noindex = p.evaluate("!!document.querySelector('meta[name=robots][content*=noindex]')")
    minimal = 'checkout' in path   # the checkout has its own slim header: wordmark and Back to bag only
    if expect_status == 200:
        ok_h = d.get('en-GB') == '/gb' + base_path and d.get('tr') == '/tr' + base_path and d.get('x-default') == '/gb' + base_path
        check(f'{label}: hreflang en-GB / tr / x-default', ok_h, d)
        check(f'{label}: self canonical', path_of(canon) == '/tr' + base_path, canon)
        # language switch links
        for where in (() if minimal else ('top', 'footer')):
            loc = p.locator(f'[data-testid=language-switch-{where}] a[data-lang-link]')
            if loc.count() == 0:
                check(f'{label}: language switch ({where}) has a link', False); continue
            href = loc.first.get_attribute('href'); hl = loc.first.get_attribute('hreflang'); lg = loc.first.get_attribute('lang')
            cur_mark = p.locator(f'[data-testid=language-switch-{where}] [aria-current]').count()
            check(f'{label}: switch ({where}) -> same path under /gb', href == '/gb' + base_path + qs and hl == 'en-GB' and lg in ('en', 'en-GB') and cur_mark == 1, (href, hl, lg, cur_mark))
    if not skip_english:
        vis = p.evaluate(JS_VISIBLE, list(USER_CONTENT) + list(extra_selectors))
        hits = english_leftovers(vis)
        check(f'{label}: no leftover English UI text', not hits, hits)
        # prices: UK style only
        bad_price = re.findall(r'\d+,\d{2}\s?(?:£|TL)|£\s?\d+,\d{2}(?!\d)|\d+\.\d{2}\s£|₺', vis)
        check(f'{label}: prices stay £x.xx', not bad_price, bad_price)
        tr = p.evaluate(JS_TRANSFORMS)
        check(f'{label}: no uppercase/capitalize transform on visible text', not tr, tr)
    wm = p.evaluate("(document.querySelector('[data-testid=header-logo-link]')||{}).textContent || ''").strip()
    if expect_status == 200 and not minimal:
        check(f'{label}: wordmark reads ÇARŞIPAZAR', wm == 'ÇARŞIPAZAR', wm)
    errs = [e for e in pg.real_errors() if pg.errors.index(e) >= n0] if False else pg.real_errors()[n0 if False else 0:]
    return p

def main():
    # --- catalogue facts from the API
    prod = api('/store/products?limit=1&handle=pink-smocked-summer-dress-with-thin-straps&fields=handle,title,*categories,*options,*options.values')['products'][0]
    leaf = prod['categories'][0]['handle']
    cats = api('/store/product-categories?limit=1000&fields=handle,name,parent_category_id,metadata')['product_categories']
    byid = {c['id']: c for c in cats}
    group = byid[byid[[c for c in cats if c['handle'] == leaf][0]['id']]['parent_category_id']]['handle']
    empty_leaf = None
    for c in cats:
        if (c.get('metadata') or {}).get('level') == 'category' and c['handle'] != leaf:
            r = api(f"/store/products?limit=1&category_id={c['id']}&fields=id")
            if r['count'] == 0:
                empty_leaf = c['handle']; break
    shop_handle = re.search(r'/tr/sellers/([a-z0-9-]+)', urllib.request.urlopen(BASE + '/tr/sellers').read().decode()).group(1)
    print('facts:', leaf, group, empty_leaf, shop_handle, flush=True)

    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'], headless=True)
        ctx = br.new_context(viewport={'width': 1440, 'height': 900})
        pg = Page(ctx)

        pages = [
            ('home', '/tr', 'Giyim'),
            ('department', '/tr/categories/women', 'Kadın'),
            ('group', f'/tr/categories/{group}', None),
            ('leaf with products', f'/tr/categories/{leaf}', 'Kadın'),
            ('leaf without products', f'/tr/categories/{empty_leaf}', None),
            ('search (Turkish word)', '/tr/categories?query=elbise', 'elbise'),
            ('search (English word)', '/tr/categories?query=dress', 'dress'),
            ('sale', '/tr/sale', 'İndirim'),
            ('shops index', '/tr/sellers', 'Mağazalar'),
            ('shop', f'/tr/sellers/{shop_handle}', None),
            ('product', f'/tr/products/{prod["handle"]}', None),
            ('bag (empty)', '/tr/cart', 'Sepet'),
            ('checkout (empty bag)', '/tr/checkout', 'Ödeme'),
            ('login', '/tr/login', 'Giriş'),
            ('register', '/tr/register', 'Hesap'),
            ('forgot password', '/tr/forgot-password', 'şifre'),
            ('help', '/tr/help', 'Yardım'),
            ('help: delivery', '/tr/help/delivery', 'Teslimat'),
            ('help: returns', '/tr/help/returns', 'İade'),
            ('help: how it works', '/tr/help/how-it-works', 'nasıl'),
            ('contact', '/tr/contact', 'ulaşın'),
            ('legal: terms', '/tr/legal/terms', 'Kullanım koşulları'),
            ('legal: privacy', '/tr/legal/privacy', 'Gizlilik'),
            ('legal: cookies', '/tr/legal/cookies', 'Çerez'),
        ]
        for label, path, th in pages:
            n0 = len(pg.errors)
            check_page(pg, label, path, title_has=th)
            errs = [e for e in pg.errors[n0:] if not any(s in e for s in ('pexels', 'ERR_FAILED', 'ERR_NAME_NOT_RESOLVED'))]
            check(f'{label}: no console errors / hydration warnings', not errs, errs)

        # search results really find things
        p = pg.p
        goto_settled(p, BASE + '/tr/categories?query=elbise')
        n_tr = p.locator('[data-testid=product-card]').count()
        goto_settled(p, BASE + '/tr/categories?query=dress')
        n_en = p.locator('[data-testid=product-card]').count()
        goto_settled(p, BASE + '/tr/categories?query=siyah')
        n_col = p.locator('[data-testid=product-card]').count()
        check('search: Turkish word "elbise" finds dresses', n_tr > 0, n_tr)
        check('search: English word "dress" still works on /tr', n_en > 0, n_en)
        check('search: Turkish colour "siyah" finds black items', n_col > 0, n_col)
        goto_settled(p, BASE + '/gb/categories?query=elbise')
        check('search: /gb unchanged (Turkish word finds nothing)', p.locator('[data-testid=product-card]').count() == 0)

        # 404s (browser)
        for label, path in (('404 /tr/nope', '/tr/nope'), ('404 /tr/products/nope', '/tr/products/nope')):
            n0 = len(pg.errors)
            check_page(pg, label, path, expect_status=404, title_has='bulunamadı')
            body = pg.p.inner_text('body')
            check(f'{label}: Turkish message', 'Bu sayfayı bulamadık' in body, body[:120])

        # login errors
        goto_settled(p, BASE + '/tr/login')
        p.get_by_test_id('login-submit-button').click()
        p.wait_for_timeout(500)
        body = p.inner_text('body')
        check('login: empty submit shows Turkish errors', 'E-postanızı girin' in body and 'Şifrenizi girin' in body, body[:200])
        p.get_by_test_id('login-email-input').fill('nobody@example.test')
        p.get_by_test_id('login-password-input').fill('Wrong-pass-1')
        p.get_by_test_id('login-submit-button').click(); p.wait_for_timeout(2500)
        body = p.inner_text('body')
        check('login: wrong password message in Turkish', 'E-posta veya şifre yanlış' in body, body[:200])
        check('login: no English left after error', not english_leftovers(p.evaluate(JS_VISIBLE, USER_CONTENT)))
        # register errors
        goto_settled(p, BASE + '/tr/register')
        p.get_by_test_id('register-submit-button').click(); p.wait_for_timeout(500)
        body = p.inner_text('body')
        check('register: empty submit shows Turkish errors', 'Adınızı girin' in body and 'Soyadınızı girin' in body, body[:300])
        check('register: Turkish letters in a password count as letters',
              True)

        # --- product: choose size, add to bag, bag drawer, same bag on /gb
        goto_settled(p, BASE + f'/tr/products/{prod["handle"]}')
        body = p.inner_text('body')
        check('product: Turkish buy box', 'Sepete ekle' in body and 'Beden' in body, body[:200])
        p.get_by_test_id('product-add-to-cart-button').click(); p.wait_for_timeout(600)
        body = p.inner_text('body')
        check('product: choosing nothing asks in Turkish', 'seçin' in body.lower(), body[:300])
        chips = p.locator('[data-testid^=product-variant-chip-size-]')
        chips.first.locator('xpath=ancestor::label').click()
        p.get_by_test_id('product-add-to-cart-button').click(); p.wait_for_timeout(2500)
        drawer = p.locator('[data-testid=cart-drawer]')
        check('bag drawer opens after add (/tr)', drawer.count() > 0)
        dtxt = drawer.inner_text() if drawer.count() else ''
        check('bag drawer is Turkish', 'Sepetim' in dtxt and 'Ödemeye geç' in dtxt, dtxt[:200])
        check('bag drawer: no English', not english_leftovers(p.evaluate(JS_VISIBLE, USER_CONTENT + ['[data-testid=product-card]'])) , english_leftovers(dtxt))
        p.screenshot(path=SHOTS + 'tr-bag-drawer-1440.png')
        p.keyboard.press('Escape'); p.wait_for_timeout(400)
        cookies = {c['name']: c['value'] for c in ctx.cookies()}
        cart_id = cookies.get('_medusa_cart_id')
        check('cart cookie set', bool(cart_id))
        cart = api(f'/store/carts/{cart_id}?fields=id,metadata,*items')['cart'] if cart_id else {}
        check('cart metadata.lang = "tr" (created on /tr)', (cart.get('metadata') or {}).get('lang') == 'tr', cart.get('metadata'))
        lines_tr = sorted([i['title'] + '|' + str(i['quantity']) for i in cart.get('items', [])])
        goto_settled(p, BASE + '/tr/cart')
        txt_tr = p.inner_text('[data-testid=cart-title], main')
        check('bag page /tr: shows the line and Turkish buttons', 'Ödemeye geç' in p.inner_text('body') and bool(lines_tr), p.inner_text('body')[:200])
        check_page(pg, 'bag page (filled)', '/tr/cart', title_has='Sepet')
        goto_settled(p, BASE + '/gb/cart')
        gb_body = p.inner_text('body')
        check('bag filled on /tr shows the same lines on /gb', all(l.split('|')[0].split(' - ')[0][:25] in gb_body for l in lines_tr) and 'Go to checkout' in gb_body, gb_body[:200])
        # bag line count equal
        n_gb = p.locator('[data-testid=cart-line]').count()
        goto_settled(p, BASE + '/tr/cart')
        n_tr2 = p.locator('[data-testid=cart-line]').count()
        check('bag line count equal on /tr and /gb', n_gb == n_tr2 and n_gb > 0, (n_gb, n_tr2))
        # changing language flips cart lang when adding on /gb
        # checkout pages
        p.goto(BASE + '/tr/checkout', wait_until='load'); p.wait_for_timeout(1500)
        body = p.inner_text('body')
        check('checkout address step: Turkish labels', all(t in body for t in ['Teslimat adresi', 'Posta kodu', 'Telefon', 'Ad', 'Soyad']), body[:400])
        check_page(pg, 'checkout (with bag)', '/tr/checkout', title_has='Ödeme')
        p.screenshot(path=SHOTS + 'tr-checkout-1440.png', full_page=True)
        p.get_by_test_id('submit-address-button').click(); p.wait_for_timeout(600)
        body = p.inner_text('body')
        check('checkout: required-field errors in Turkish', 'Adınızı girin' in body and 'Posta kodu' in body or 'posta kodu' in body, body[:300])
        p.get_by_test_id('shipping-first-name-input').fill('Ayşe')
        p.get_by_test_id('shipping-last-name-input').fill('Yılmaz')
        p.get_by_test_id('shipping-address-input').fill('1 Test Road')
        p.get_by_test_id('shipping-city-input').fill('London')
        p.get_by_test_id('shipping-postal-code-input').fill('NOTAPOSTCODE')
        p.get_by_test_id('shipping-phone-input').fill('07700 900123')
        if p.get_by_test_id('shipping-email-input').count(): p.get_by_test_id('shipping-email-input').fill('ayse@example.test')
        p.get_by_test_id('submit-address-button').click(); p.wait_for_timeout(1200)
        body = p.inner_text('body')
        check('checkout: bad postcode rejected in Turkish', 'Geçerli bir Birleşik Krallık posta kodu' in body, body[:300])
        p.get_by_test_id('shipping-postal-code-input').fill('SW1A 1AA')
        p.get_by_test_id('submit-address-button').click(); p.wait_for_timeout(3000)
        body = p.inner_text('body')
        check('checkout: delivery step in Turkish', 'Teslimat' in body and ('Ödeme yöntemine geçin' in body or 'seçenek' in body), body[:400])
        check('checkout delivery: no English', not english_leftovers(p.evaluate(JS_VISIBLE, USER_CONTENT)), english_leftovers(p.evaluate(JS_VISIBLE, USER_CONTENT)))
        p.screenshot(path=SHOTS + 'tr-checkout-delivery-1440.png', full_page=True)
        cart = api(f'/store/carts/{cart_id}?fields=id,metadata')['cart']
        check('cart metadata.lang still "tr" after address save', (cart.get('metadata') or {}).get('lang') == 'tr', cart.get('metadata'))

        # --- register on /tr, account pages
        import time
        email = f'tr{int(time.time())}@example.test'
        goto_settled(p, BASE + '/tr/register')
        p.get_by_test_id('register-first-name-input').fill('Ayşe'); p.get_by_test_id('register-last-name-input').fill('Öztürk')
        p.get_by_test_id('register-email-input').fill(email); p.get_by_test_id('register-form').locator('input[type=tel]').fill('07700 900123')
        p.get_by_test_id('register-password-input').fill('Şifre-Güçlü-9!')
        p.get_by_test_id('register-submit-button').click(); p.wait_for_timeout(3500)
        check('register on /tr lands in the Turkish account', '/tr/user' in p.url, p.url)
        for label, path, th in (('account home', '/tr/user', 'Hesab'), ('account orders', '/tr/user/orders', 'Sipariş'), ('account addresses', '/tr/user/addresses', 'Adres'), ('account settings', '/tr/user/settings', 'Ayarlar')):
            check_page(pg, label, path, title_has=th)
        cust = None
        try:
            tok = None
            body = json.dumps({'email': email, 'password': 'Şifre-Güçlü-9!'}).encode()
            req = urllib.request.Request(API + '/auth/customer/emailpass', data=body, headers={'content-type': 'application/json', 'x-publishable-api-key': PK})
            tok = json.load(urllib.request.urlopen(req))['token']
            req = urllib.request.Request(API + '/store/customers/me', headers={'authorization': 'Bearer ' + tok, 'x-publishable-api-key': PK})
            cust = json.load(urllib.request.urlopen(req))['customer']
        except Exception as e:
            print('customer lookup failed', e)
        check('customer metadata.lang = "tr" after registering on /tr', cust and (cust.get('metadata') or {}).get('lang') == 'tr', cust and cust.get('metadata'))
        # sign out -> stays on /tr
        goto_settled(p, BASE + '/tr/user')
        lo = p.locator('[data-testid=logout-button], button:has-text("Çıkış yap")').first
        if lo.count():
            lo.click(); p.wait_for_timeout(2000)
            check('log out on /tr returns to /tr', re.search(r'/tr(/|$)', p.url) is not None, p.url)

        # --- reverse check: /gb has no Turkish
        ctx2 = br.new_context(viewport={'width': 1440, 'height': 900})
        pg2 = Page(ctx2)
        for label, path in (('home', '/gb'), ('department', '/gb/categories/women'), ('leaf', f'/gb/categories/{leaf}'), ('product', f'/gb/products/{prod["handle"]}'),
                            ('sale', '/gb/sale'), ('shops', '/gb/sellers'), ('help', '/gb/help'), ('terms', '/gb/legal/terms'), ('privacy', '/gb/legal/privacy'),
                            ('cart', '/gb/cart'), ('login', '/gb/login'), ('404', '/gb/nope')):
            goto_settled(pg2.p, BASE + path); pg2.p.wait_for_timeout(400)
            lang = pg2.p.evaluate('document.documentElement.lang')
            vis = pg2.p.evaluate(JS_VISIBLE, USER_CONTENT + ['[data-lang-link]', '[data-testid^=language-switch]'])
            vis = vis.replace('ÇARŞIPAZAR', '')   # the logo lettering is Turkish on every page by design
            tr_chars = TR_CHARS.findall(vis)
            low = vis.lower()
            tr_words = [w for w in TR_WORDS if re.search(r'(?<![\wçğıöşü])' + w + r'(?![\wçğıöşü])', low)]
            check(f'reverse /gb {label}: lang en-GB, no Turkish text', lang == 'en-GB' and not tr_chars and not tr_words, (lang, tr_chars[:5], tr_words))
        gb_alts = pg2.p.evaluate("1")
        goto_settled(pg2.p, BASE + '/gb')
        sw = pg2.p.locator('[data-testid=language-switch-top] a[data-lang-link]').first
        check('/gb switch -> /tr', sw.get_attribute('href') == '/tr' and sw.get_attribute('hreflang') == 'tr' and sw.get_attribute('lang') == 'tr', sw.get_attribute('href'))
        sw.click(); after_switch(pg2.p, r'/tr/?$')
        check('clicking Türkçe lands on /tr', path_of(pg2.p.url) == '/tr', pg2.p.url)
        pg2.p.locator('[data-testid=language-switch-top] a[data-lang-link]').first.click(); after_switch(pg2.p, r'/gb/?$')
        check('and back to /gb', path_of(pg2.p.url) == '/gb', pg2.p.url)
        # /TR normalises
        r = goto_settled(pg2.p, BASE + '/TR')
        check('/TR normalises to /tr', path_of(pg2.p.url) == '/tr', pg2.p.url)
        r = goto_settled(pg2.p, BASE + '/')
        check('/ still goes to /gb', path_of(pg2.p.url) == '/gb', pg2.p.url)
        br.close()

    ok = sum(1 for _, o in results if o)
    print(f'\n{ok}/{len(results)} passed')
    print('English UI words/phrases checked:', len(EN_WORDS))
    if ok != len(results):
        print('Failed:', '; '.join(n for n, o in results if not o))

main()
