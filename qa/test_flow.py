"""Purchase paths against the storefront (default http://localhost:13002). Run with preview mode OFF and the API as it is
(CHECKOUT_DISABLED off). Hardened copy of test_flow2.py: every read of page text after a navigation first waits for the
specific element it expects (page content now streams in a fraction of a second after the shell), and server actions are
awaited by their response, not by fixed sleeps. Adds: a full purchase on /tr with Turkish assertions, order and customer
metadata.lang (read from the database, read only), logged-out order links, reset-password routes, the language switch in
the checkout header, and the checkout-pass cases that can run with preview off.
Usage: python3 test_flow3.py [base] ; prints PASS/FAIL lines and a total."""
import os as _os
REPO = _os.environ.get('REPO', _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__))))
SHOTS_DIR = _os.environ.get('SHOTS', '/tmp/carsipazar-qa/')
_os.makedirs(SHOTS_DIR, exist_ok=True)
import os, re, subprocess, sys, time
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:13002').rstrip('/')
SHOTS = SHOTS_DIR
STOREFRONT = REPO + '/apps/storefront/src/lib/i18n/messages/'
results = []

def check(name, ok, detail=''):
    results.append((name, bool(ok)))
    print(('PASS ' if ok else 'FAIL ') + name + ((' :: ' + str(detail)[:300]) if detail and not ok else ''), flush=True)

def money(txt):
    return [float(x.replace(',', '')) for x in re.findall(r'£\s?([\d,]+(?:\.\d{1,2})?)', txt)]

def load_dict(lang):
    d = {}
    for line in open(STOREFRONT + f'{lang}.ts', encoding='utf-8'):
        m = re.match(r'\s*"([^"]+)":\s*"((?:[^"\\]|\\.)*)"', line)
        if m: d[m.group(1)] = m.group(2).replace('\\"', '"')
    return d
DICT = {'gb': load_dict('en'), 'tr': load_dict('tr')}
def T(loc, key): return DICT[loc][key]

def db(sql):
    r = subprocess.run(['psql', '-h', '127.0.0.1', '-p', '5440', '-U', 'postgres', 'mercur', '-At', '-c', sql], capture_output=True, text=True, env={**os.environ, 'PGPASSWORD': 'postgres'}, timeout=30)
    return r.stdout.strip()

def order_langs(og):
    """metadata.lang of every shop order in an order group."""
    out = db(f"select o.metadata->>'lang' from order_group_order g join \"order\" o on o.id = g.order_id where g.order_group_id = '{og}'")
    return [x for x in out.splitlines() if x]

def customer_lang(email):
    return db(f"select metadata->>'lang' from customer where email = '{email}' and has_account")

def post_action(page):
    return page.expect_response(lambda r: r.request.method == 'POST' and bool(r.request.headers.get('next-action')), timeout=25000)

def add_product(page, loc, handle, size=None):
    page.goto(f'{BASE}/{loc}/products/{handle}', wait_until='domcontentloaded')
    page.wait_for_selector('[data-testid="product-add-to-cart-button"]', timeout=25000)
    if size:
        page.locator(f'label:has([data-testid="product-variant-chip-size-{size.lower()}"])').click()
    with post_action(page):
        page.get_by_test_id('product-add-to-cart-button').click()
    page.wait_for_function("(() => { const d = document.querySelector('[data-testid=cart-drawer]'); return !!d && /£/.test(d.innerText); })()", timeout=20000)
    page.keyboard.press('Escape'); page.wait_for_timeout(500)

def open_bag(page, loc):
    page.goto(f'{BASE}/{loc}/cart', wait_until='domcontentloaded')
    page.wait_for_selector('[data-testid="cart-checkout-button"]', timeout=25000)

def go_checkout_from_bag(page, loc):
    open_bag(page, loc)
    page.get_by_test_id('cart-checkout-button').click()
    page.wait_for_url(re.compile('/checkout'))
    page.wait_for_selector('[data-testid="checkout-step-address"]', timeout=25000)
    page.wait_for_selector('[data-testid="shipping-first-name-input"]', timeout=25000)

def fill_address(page, email=None, postcode='sw1a1aa', phone='07700 900123'):
    page.get_by_test_id('shipping-first-name-input').fill('Test')
    page.get_by_test_id('shipping-last-name-input').fill('Buyer')
    page.get_by_test_id('shipping-address-input').fill('1 Test Road')
    page.get_by_test_id('shipping-city-input').fill('London')
    page.get_by_test_id('shipping-postal-code-input').fill(postcode)
    page.get_by_test_id('shipping-phone-input').fill(phone)
    if email is not None:
        page.get_by_test_id('shipping-email-input').fill(email)

def checkout_address_validation(page, loc, guest=True):
    page.get_by_test_id('submit-address-button').click()
    page.wait_for_function('t => document.body.innerText.includes(t)', arg=T(loc, 'checkout.err.firstName'), timeout=10000)
    body = page.inner_text('body')
    check(f'{loc} address: required fields show errors', T(loc, 'checkout.err.firstName') in body and T(loc, 'checkout.err.address') in body and T(loc, 'checkout.err.city') in body, body[:300])
    if loc == 'gb':
        check('address: labels are UK wording', all(t in body for t in ['Delivery address', 'Town or city', 'County (optional)', 'Postcode', 'Company (optional)', 'Phone']) and 'Shipping' not in body and 'State / Province' not in body)
    fill_address(page, email='buyer@example.test' if guest else None, postcode='NOTAPOSTCODE', phone='abc')
    page.get_by_test_id('submit-address-button').click()
    page.wait_for_function('t => document.body.innerText.includes(t)', arg=T(loc, 'checkout.err.phoneFormat'), timeout=10000)
    body = page.inner_text('body')
    check(f'{loc} address: bad postcode rejected', T(loc, 'checkout.err.postcode') in body)
    check(f'{loc} address: bad phone rejected', T(loc, 'checkout.err.phoneFormat') in body)

def do_delivery_and_payment(page, tag, loc='gb'):
    page.wait_for_url(re.compile('step=delivery'), timeout=20000)
    page.wait_for_selector('[data-testid="delivery-shop"]', timeout=20000)
    shops = page.locator('[data-testid="delivery-shop"]')
    n = shops.count()
    check(f'{tag}: delivery options listed per shop ({n})', n >= 1)
    sorted_ok = True
    for i in range(n):
        prices = [money(t)[0] for t in shops.nth(i).locator('label').all_inner_texts()]
        if prices != sorted(prices): sorted_ok = False
    check(f'{tag}: delivery options cheapest first', sorted_ok)
    chosen = 0.0
    for i in range(n):
        first = shops.nth(i).locator('label').first
        chosen += money(first.inner_text())[0]
        with post_action(page):
            first.click()
    # the summary follows the choices: wait for it to show the delivery total
    page.wait_for_function('c => { const s = document.querySelector("[data-testid=checkout-summary] [data-testid=cart-summary]"); if (!s) return false; const m = [...s.innerText.matchAll(/£\\s?([\\d,]+(?:\\.\\d{1,2})?)/g)].map(x => parseFloat(x[1].replace(",", ""))); return m.length >= 3 && Math.abs(m[1] - c) < 0.01; }', arg=chosen, timeout=15000)
    summary = page.get_by_test_id('checkout-summary').get_by_test_id('cart-summary').inner_text()
    nums = money(summary)
    items, delivery, total = nums[0], nums[1], nums[-1]
    check(f'{tag}: delivery total matches chosen options', abs(delivery - chosen) < 0.01, (delivery, chosen))
    check(f'{tag}: total = items + delivery', abs(total - (items + delivery)) < 0.01, nums)
    page.get_by_test_id('continue-to-payment').click()
    page.wait_for_url(re.compile('step=payment'))
    page.wait_for_selector('[data-testid="payment-option-pp_system_default"]', timeout=15000)
    page.get_by_test_id('payment-option-pp_system_default').check()
    page.get_by_test_id('continue-to-review').click()
    page.wait_for_url(re.compile('step=review'), timeout=20000)
    page.wait_for_selector('[data-testid="submit-order-button"]', timeout=20000)
    return items, delivery, total

def register(page, loc, email, first='Fix'):
    page.goto(f'{BASE}/{loc}/register', wait_until='domcontentloaded')
    page.wait_for_selector('[data-testid="register-submit-button"]', timeout=25000)
    page.get_by_test_id('register-first-name-input').fill(first)
    page.get_by_test_id('register-last-name-input').fill('Tester')
    page.get_by_test_id('register-email-input').fill(email)
    page.get_by_test_id('register-phone-input').fill('07700 900456')
    page.get_by_test_id('register-password-input').fill('Passw0rd!x')
    page.get_by_test_id('register-submit-button').click()
    page.wait_for_url(re.compile(rf'/{loc}/user/?$'), timeout=30000)
    page.wait_for_selector('main', timeout=15000)

def login(page, loc, email, expect_url=None):
    page.get_by_test_id('login-email-input').fill(email)
    page.get_by_test_id('login-password-input').fill('Passw0rd!x')
    page.get_by_test_id('login-submit-button').click()
    page.wait_for_url(expect_url or re.compile(rf'/{loc}/user/?$'), timeout=30000)

def logout(page):
    page.locator('main [data-testid="logout-button"]').click()
    page.wait_for_url(re.compile(r'/(gb|tr)/?$'), timeout=20000)
    page.wait_for_selector('main', timeout=20000)
    for _ in range(40):
        if not [c for c in page.context.cookies() if c['name'] == '_medusa_jwt']: break
        page.wait_for_timeout(250)

def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'])
        try:
            run(browser)
        finally:
            browser.close()
    ok = sum(1 for _, r in results if r)
    print(f'\nTOTAL {ok} passed, {len(results) - ok} failed, {len(results)} checks')
    if ok != len(results):
        print('FAILED:', '; '.join(n for n, r in results if not r))
        sys.exit(1)

# The API's stock is shared and every purchase uses it up, so the products are spread out (25 units each at the start;
# each product is bought at most twice per run).
JEANS = 'blue-denim-jeans'
BELT = 'black-textured-leather-belt-with-silver-buckle'
COAT = 'caramel-brown-textured-coat'
JUMPER = 'chunky-knitted-jumper-in-cream-and-caramel'
HELMET = 'cycling-helmet'
DUMBBELLS = 'black-hex-dumbbells-pair'
FOOTBALL = 'classic-black-and-white-football'
YOGA_BLOCKS = 'cork-yoga-blocks-set-of-two'
YOGA_MAT = 'coral-red-yoga-mat-rolled'

def run(browser):
    stamp = int(time.time())
    # ================= 1. Guest on /gb: sizes + sale + two shops =================
    ctx = browser.new_context(viewport={'width': 1440, 'height': 900})
    page = ctx.new_page()
    errors = []
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    add_product(page, 'gb', JEANS, size='M')
    add_product(page, 'gb', 'navy-blue-blazer', size='L')            # sale product
    add_product(page, 'gb', HELMET)                                   # another shop
    open_bag(page, 'gb')
    page.screenshot(path=SHOTS + 'f3_bag_d.png', full_page=True)
    body = page.inner_text('body')
    check('bag: shows "Sold by"', body.count('Sold by') >= 2, body[:200])
    check('bag: delivery worked out at checkout, no zero tax/discount', 'Worked out at checkout' in body and 'Tax' not in body and 'Discount' not in body)
    check('bag: no capitals or middle dots', not re.search(r'NAVY BLUE|LOGOUT|Joined:|·|•', body))
    details = page.get_by_test_id('cart-item-details').all_inner_texts()
    check('bag: sizes shown on lines (M jeans, L blazer)', any(re.search(r'\bM\b', d) for d in details) and any(re.search(r'\bL\b', d) for d in details), details)
    check('bag: sale product priced in GBP', len(money(page.inner_text('main'))) >= 4)
    go_checkout_from_bag(page, 'gb')
    body = page.inner_text('body')
    check('checkout: collapsed steps have hints', 'once your address is saved' in body and 'Choose how you want to pay' in body)
    page.screenshot(path=SHOTS + 'f3_checkout_d.png', full_page=True)
    # language switch in the slim header: same step, same bag, other language
    sw = page.get_by_test_id('checkout-language-switch')
    check('checkout header has the language switch (text links)', sw.count() == 1 and sw.locator('a[data-lang-link="tr"]').count() == 1, sw.count())
    checkout_address_validation(page, 'gb', guest=True)
    fill_address(page, email='buyer@example.test')
    page.get_by_test_id('submit-address-button').click()
    page.wait_for_url(re.compile('step=delivery'), timeout=20000)
    page.wait_for_selector('[data-testid="checkout-language-switch"] a[data-lang-link="tr"]')
    page.locator('[data-testid="checkout-language-switch"] a[data-lang-link="tr"]').click()
    page.wait_for_url(re.compile(r'/tr/checkout\?step=delivery'), timeout=20000)
    page.wait_for_selector('[data-testid="delivery-shop"]', timeout=25000)
    body = page.inner_text('body')
    check('switch at checkout: lands on /tr, same step, bag kept, Turkish text', 'step=delivery' in page.url and page.get_by_test_id('checkout-summary').count() == 1 and T('tr', 'checkout.step2') in body and 'Sold by' not in body, page.url)
    check('switch at checkout: address kept', 'Buyer' in body and 'SW1A 1AA' in body, body[:300])
    page.screenshot(path=SHOTS + 'f3_checkout_switched_tr.png', full_page=True)
    page.locator('[data-testid="checkout-language-switch"] a[data-lang-link="gb"]').click()
    page.wait_for_url(re.compile(r'/gb/checkout\?step=delivery'), timeout=20000)
    page.wait_for_selector('[data-testid="delivery-shop"]', timeout=25000)
    check('switch back to /gb keeps step and bag', page.get_by_test_id('checkout-summary').count() == 1 and 'Sold by' in page.inner_text('body'))
    items, delivery, total = do_delivery_and_payment(page, 'guest')
    page.screenshot(path=SHOTS + 'f3_review_d.png', full_page=True)
    check('review: no leftover "Another step will appear"', 'Another step will appear' not in page.inner_text('body'))
    page.get_by_test_id('submit-order-button').click()
    page.wait_for_url(re.compile(r'/gb/order/og_[A-Za-z0-9]+/confirmed'), timeout=40000)
    check('P1 guest lands on confirmation page', True)
    page.wait_for_selector('[data-testid="order-total"]', timeout=25000)
    page.screenshot(path=SHOTS + 'f3_confirmed_d.png', full_page=True)
    body = page.inner_text('body')
    check('P1 confirmation: shops, totals, address shown', body.count('Sold by') >= 2 and 'Delivery address' in body and abs(money(page.get_by_test_id('order-total').inner_text())[0] - total) < 0.01, body[:300])
    check('P1 confirmation: no false email sentence', 'We have sent' not in body)
    ogid = re.search(r'/order/(og_[A-Za-z0-9]+)/confirmed', page.url).group(1)
    r = ctx.request.get(f'{BASE}/gb/order/og_doesnotexist/confirmed')
    check('P11 unknown order id is a real 404', r.status == 404, r.status)
    r = ctx.request.get(f'{BASE}/gb/order/{ogid}/confirmed')
    check('confirmation reloadable for the guest', r.status == 200, r.status)
    check('guest /gb order: metadata.lang = en on every shop order', set(order_langs(ogid)) == {'en'}, order_langs(ogid))
    check('P14 no hydration error (#418) on guest path', not any('418' in e or 'Hydration' in e for e in errors), [e for e in errors if '418' in e or 'ydrat' in e][:2])
    ctx.close()

    # ================= 2. Registered customer on /gb =================
    ctx = browser.new_context(viewport={'width': 1440, 'height': 900})
    page = ctx.new_page()
    email_gb = f'fix3-gb-{stamp}@example.test'
    page.goto(f'{BASE}/gb/register', wait_until='domcontentloaded')
    page.wait_for_selector('[data-testid="register-submit-button"]', timeout=25000)
    page.get_by_test_id('register-submit-button').click()
    page.wait_for_function("document.body.innerText.includes('Enter your first name')", timeout=10000)
    b = page.inner_text('body')
    check('P4 register: empty submit shows field errors', 'Enter your first name' in b and 'Enter your email' in b and 'Choose a password' in b)
    page.get_by_test_id('register-first-name-input').fill('Fix')
    page.get_by_test_id('register-last-name-input').fill('Tester')
    page.get_by_test_id('register-email-input').fill(email_gb)
    page.get_by_test_id('register-phone-input').fill('07700 900456')
    pw = page.get_by_test_id('register-password-input')
    pw.fill('abc')
    check('register: password rules never red', 'text-red' not in page.locator('[aria-label="Password rules"]').inner_html())
    pw.fill('Passw0rd!x')
    page.get_by_test_id('register-submit-button').click()
    page.wait_for_url(re.compile('/gb/user/?$'), timeout=30000)
    page.wait_for_function("document.body.innerText.includes('Your account is ready.')", timeout=15000)
    check('register: lands in account', True)
    check('register on /gb stores customer metadata.lang = en', customer_lang(email_gb) == 'en', customer_lang(email_gb))
    page.goto(f'{BASE}/gb/user/orders', wait_until='domcontentloaded')
    page.wait_for_function("document.body.innerText.includes('No orders yet')", timeout=20000)
    check('orders: empty state before first order', True)
    add_product(page, 'gb', 'aluminium-sports-water-bottle-with-carabiner-clip')   # two offers from two shops, 25 each
    add_product(page, 'gb', BELT, size='M')
    go_checkout_from_bag(page, 'gb')
    page.wait_for_selector('[data-testid="shipping-email-input"]')
    em = page.get_by_test_id('shipping-email-input')
    check('P8 email prefilled and read only for account holder', em.input_value() == email_gb and em.get_attribute('readonly') is not None, em.input_value())
    fill_address(page)
    page.get_by_test_id('submit-address-button').click()
    items, delivery, total = do_delivery_and_payment(page, 'customer')
    page.get_by_test_id('submit-order-button').click()
    page.wait_for_url(re.compile(r'/gb/user/orders/og_'), timeout=40000)
    check('customer lands on the order in the account', True)
    page.wait_for_selector('[data-testid="order-total"]', timeout=25000)
    body = page.inner_text('body')
    check('order detail: lines, shops and total match', 'Sold by' in body and abs(money(page.get_by_test_id('order-total').inner_text())[0] - total) < 0.01, body[:300])
    og_gb = re.search(r'(og_[A-Za-z0-9]+)', page.url).group(1)
    check('customer /gb order: metadata.lang = en', set(order_langs(og_gb)) == {'en'}, order_langs(og_gb))
    page.screenshot(path=SHOTS + 'f3_order_detail_d.png', full_page=True)
    page.goto(f'{BASE}/gb/user/orders', wait_until='domcontentloaded')
    page.wait_for_selector('[data-testid="order-row"]', timeout=25000)
    check('P2 order list shows the order', page.get_by_test_id('order-row').count() >= 1 and 'No orders yet' not in page.inner_text('body'))
    r = ctx.request.get(f'{BASE}/gb/user/orders/order_01XXXXXXXX')
    check('P2 single order id does not crash (404)', r.status == 404, r.status)
    # quantity cap
    add_product(page, 'gb', 'koala-print-school-backpack')
    open_bag(page, 'gb')
    line = page.locator('[data-testid="cart-line"]', has_text='koala').first
    inc = line.get_by_test_id('cart-item-quantity-increase')
    for _ in range(40):
        if inc.is_disabled(): break
        with post_action(page):
            inc.click()
    qty = int(line.get_by_test_id('cart-item-quantity-value').inner_text())
    check('P9 plus button stops at stock', inc.is_disabled() and 1 < qty <= 25, qty)
    # logged-in language flips: log out, log in on /tr -> customer lang follows
    page.goto(f'{BASE}/gb/user', wait_until='domcontentloaded'); page.wait_for_selector('[data-testid="logout-button"]', timeout=20000)
    logout(page)
    page.goto(f'{BASE}/tr/login', wait_until='domcontentloaded'); page.wait_for_selector('[data-testid="login-submit-button"]', timeout=20000)
    login(page, 'tr', email_gb)
    time.sleep(0.5)
    check('login on /tr updates customer metadata.lang to tr', customer_lang(email_gb) == 'tr', customer_lang(email_gb))
    ctx.close()

    # ================= 3. Full purchase on /tr (guest), Turkish assertions =================
    ctx = browser.new_context(viewport={'width': 1440, 'height': 900})
    page = ctx.new_page()
    errors = []
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    add_product(page, 'tr', COAT, size='M')
    add_product(page, 'tr', DUMBBELLS)
    open_bag(page, 'tr')
    body = page.inner_text('body')
    check('/tr bag: Turkish title and checkout button', T('tr', 'bag.title') in body or 'Sepet' in body, body[:200])
    check('/tr bag: "Satan mağaza", no English "Sold by"', 'Satan mağaza' in body and 'Sold by' not in body, body[:300])
    go_checkout_from_bag(page, 'tr')
    body = page.inner_text('body')
    check('/tr checkout: Turkish step titles, no preview block', T('tr', 'checkout.step1') in body and T('tr', 'checkout.step3') in body and page.get_by_test_id('checkout-test-access').count() == 0)
    page.screenshot(path=SHOTS + 'f3_tr_checkout.png', full_page=True)
    checkout_address_validation(page, 'tr', guest=True)
    fill_address(page, email='alici@example.test')
    page.get_by_test_id('submit-address-button').click()
    items, delivery, total = do_delivery_and_payment(page, 'tr guest', 'tr')
    body = page.inner_text('body')
    check('/tr review: "Siparişi tamamla" button, "Manuel ödeme"', page.get_by_test_id('submit-order-button').inner_text().strip() == T('tr', 'checkout.placeOrder') and T('tr', 'checkout.manualPayment') in body, page.get_by_test_id('submit-order-button').inner_text())
    page.screenshot(path=SHOTS + 'f3_tr_review.png', full_page=True)
    page.get_by_test_id('submit-order-button').click()
    page.wait_for_url(re.compile(r'/tr/order/og_[A-Za-z0-9]+/confirmed'), timeout=40000)
    page.wait_for_selector('[data-testid="order-total"]', timeout=25000)
    body = page.inner_text('body')
    check('/tr confirmation: Turkish thanks text, shops, total', T('tr', 'order.thanks') in body and 'Satan mağaza' in body and abs(money(page.get_by_test_id('order-total').inner_text())[0] - total) < 0.01, body[:300])
    page.screenshot(path=SHOTS + 'f3_tr_confirmed.png', full_page=True)
    og_tr_guest = re.search(r'(og_[A-Za-z0-9]+)', page.url).group(1)
    check('guest /tr order: metadata.lang = tr on every shop order (cart lang reached the order)', set(order_langs(og_tr_guest)) == {'tr'}, order_langs(og_tr_guest))
    check('/tr purchase: no hydration error (#418)', not any('418' in e or 'Hydration' in e for e in errors), [e for e in errors if '418' in e or 'ydrat' in e][:2])
    ctx.close()

    # ================= 4. Registered customer on /tr; language follows =================
    ctx = browser.new_context(viewport={'width': 1440, 'height': 900})
    page = ctx.new_page()
    email_tr = f'fix3-tr-{stamp}@example.test'
    register(page, 'tr', email_tr, first='Deneme')
    check('register on /tr stores customer metadata.lang = tr', customer_lang(email_tr) == 'tr', customer_lang(email_tr))
    check('/tr account page is Turkish', T('tr', 'account.ready') in page.inner_text('body'), page.inner_text('body')[:200])
    # a bag started on /gb follows a switch to /tr: cart metadata.lang flips with the language
    add_product(page, 'gb', JUMPER, size='M')
    cart_id = [c['value'] for c in ctx.cookies() if c['name'] == '_medusa_cart_id'][0]
    check('cart created on /gb has metadata.lang = en', db(f"select metadata->>'lang' from cart where id = '{cart_id}'") == 'en', db(f"select metadata->>'lang' from cart where id = '{cart_id}'"))
    add_product(page, 'tr', FOOTBALL)
    check('same bag after adding on /tr: metadata.lang = tr (follows the language switch)', db(f"select metadata->>'lang' from cart where id = '{cart_id}'") == 'tr', db(f"select metadata->>'lang' from cart where id = '{cart_id}'"))
    go_checkout_from_bag(page, 'tr')
    fill_address(page)
    page.get_by_test_id('submit-address-button').click()
    do_delivery_and_payment(page, 'tr customer', 'tr')
    page.get_by_test_id('submit-order-button').click()
    page.wait_for_url(re.compile(r'/tr/user/orders/og_'), timeout=40000)
    page.wait_for_selector('[data-testid="order-total"]', timeout=25000)
    og_tr = re.search(r'(og_[A-Za-z0-9]+)', page.url).group(1)
    body = page.inner_text('body')
    check('/tr customer lands on the Turkish order page', T('tr', 'account.allOrders') in body and 'Satan mağaza' in body, body[:200])
    check('customer /tr order: metadata.lang = tr', set(order_langs(og_tr)) == {'tr'}, order_langs(og_tr))
    # order placed on /gb by the /tr customer flips the customer to en
    add_product(page, 'gb', YOGA_BLOCKS)
    go_checkout_from_bag(page, 'gb')
    fill_address(page)
    page.get_by_test_id('submit-address-button').click()
    do_delivery_and_payment(page, 'switch to gb', 'gb')
    page.get_by_test_id('submit-order-button').click()
    page.wait_for_url(re.compile(r'/gb/user/orders/og_'), timeout=40000)
    page.wait_for_selector('[data-testid="order-total"]', timeout=25000)
    time.sleep(0.5)
    check('order placed on /gb updates customer metadata.lang to en', customer_lang(email_tr) == 'en', customer_lang(email_tr))
    check('and that order has metadata.lang = en', set(order_langs(re.search(r'(og_[A-Za-z0-9]+)', page.url).group(1))) == {'en'})
    ctx.close()

    # ================= 5. Links in emails: order and reset-password, both languages =================
    ctx = browser.new_context(viewport={'width': 1440, 'height': 900})
    page = ctx.new_page()
    for loc in ('tr', 'gb'):
        page.goto(f'{BASE}/{loc}/user/orders/{og_tr}', wait_until='domcontentloaded')
        page.wait_for_url(re.compile(rf'/{loc}/login'), timeout=20000)
        page.wait_for_selector('[data-testid="login-form"]', timeout=20000)
        url = page.url
        check(f'/{loc} order link logged out -> /{loc}/login with return address', f'sessionRequired=true' in url and f'next=' in url and og_tr in url, url)
        check(f'/{loc} login page shows the "please log in" line in its language', T(loc, 'auth.loginRequired') in page.inner_text('body'))
        login(page, loc, email_tr, expect_url=re.compile(rf'/{loc}/user/orders/og_'))
        page.wait_for_selector('[data-testid="order-total"]', timeout=25000)
        check(f'/{loc} after login the shopper is back on the order', og_tr in page.url and f'/{loc}/user/orders/' in page.url, page.url)
        page.goto(f'{BASE}/{loc}/user', wait_until='domcontentloaded'); page.wait_for_selector('[data-testid="logout-button"]', timeout=20000)
        logout(page)
    # somebody else's order id is a 404 even when signed in
    page.goto(f'{BASE}/tr/login', wait_until='domcontentloaded'); page.wait_for_selector('[data-testid="login-submit-button"]')
    login(page, 'tr', email_gb)
    r = ctx.request.get(f'{BASE}/tr/user/orders/{og_tr}')
    check("another customer's order id -> 404", r.status == 404, r.status)
    for loc in ('tr', 'gb'):
        r = page.goto(f'{BASE}/{loc}/reset-password?token=abc.def.ghi', wait_until='domcontentloaded')
        page.wait_for_selector('main form', timeout=20000)
        check(f'/{loc}/reset-password?token=... exists and shows the new-password form', r.status == 200 and page.locator('input[type=password]').count() >= 1 and T(loc, 'auth.setNew') in page.inner_text('body'), r.status)
    ctx.close()

    # ================= 6. Checkout pass with preview OFF =================
    ctx = browser.new_context(viewport={'width': 1440, 'height': 900})
    page = ctx.new_page()
    PASSV = 'Tp+9/Zk=_test-PASS-0123456789abcdef'
    page.goto(f'{BASE}/gb/cart?checkout_pass={PASSV}', wait_until='domcontentloaded')
    page.wait_for_selector('main', timeout=20000)
    check('pass: final URL has no checkout_pass', 'checkout_pass' not in page.url and page.url.endswith('/gb/cart'), page.url)
    check('pass: not in HTML', PASSV not in page.content() and 'checkout_pass' not in page.content())
    check('pass: not in document.cookie', '_cp_checkout_pass' not in page.evaluate('document.cookie') and 'Tp' not in page.evaluate('document.cookie'))
    ck = [c for c in ctx.cookies() if c['name'] == '_cp_checkout_pass']
    check('pass: cookie httpOnly, Lax, ~30 days', len(ck) == 1 and ck[0]['httpOnly'] and ck[0]['sameSite'] == 'Lax' and 29.9 < (ck[0]['expires'] - time.time()) / 86400 < 30.1, ck)
    # with preview off the cookie changes nothing visible: normal checkout, no banner, no test-access line
    add_product(page, 'gb', YOGA_MAT)
    go_checkout_from_bag(page, 'gb')
    check('pass + preview off: no banner, no test-access line', page.get_by_test_id('preview-notice').count() == 0 and page.get_by_test_id('checkout-test-access').count() == 0)
    fill_address(page, email='buyer@example.test')
    page.get_by_test_id('submit-address-button').click()
    do_delivery_and_payment(page, 'pass', 'gb')
    page.get_by_test_id('submit-order-button').click()
    page.wait_for_url(re.compile(r'/gb/order/og_[A-Za-z0-9]+/confirmed'), timeout=40000)
    check('pass + preview off: order placed normally', True)
    page.goto(f'{BASE}/tr/checkout?step=review&checkout_pass=off', wait_until='domcontentloaded')
    page.wait_for_selector('main', timeout=20000)
    check('pass=off: URL clean (step kept) and cookie deleted', 'checkout_pass' not in page.url and not [c for c in ctx.cookies() if c['name'] == '_cp_checkout_pass'], page.url)
    # redirect + cookie behind the reverse proxy (headers as the proxy sets them)
    hdr = {'Host': 'carsipazar.co.uk', 'X-Forwarded-Proto': 'https', 'X-Forwarded-Host': 'carsipazar.co.uk'}
    r = ctx.request.get(f'{BASE}/gb/cart?a=1&checkout_pass={PASSV}&b=2', headers=hdr, max_redirects=0)
    loc_h = r.headers.get('location', '')
    sc = r.headers.get('set-cookie', '')
    check('behind proxy: 307, Location relative or public host (never localhost), param removed', r.status == 307 and 'localhost' not in loc_h and '127.0.0.1' not in loc_h and 'checkout_pass' not in loc_h and loc_h in ('/gb/cart?a=1&b=2', 'https://carsipazar.co.uk/gb/cart?a=1&b=2'), (r.status, loc_h))
    check('behind proxy: cookie is Secure, HttpOnly, SameSite=Lax', 'Secure' in sc and 'HttpOnly' in sc and 'SameSite=lax' in sc.replace('Lax', 'lax'), sc)
    r = ctx.request.get(f'{BASE}/gb?checkout_pass=abc', max_redirects=0)
    check('plain http: cookie without Secure', r.status == 307 and 'Secure' not in r.headers.get('set-cookie', ''), r.headers.get('set-cookie'))
    r = ctx.request.get(f'{BASE}/gb?checkout_pass=off', headers=hdr, max_redirects=0)
    check('off behind proxy: cookie expired (Max-Age=0)', 'Max-Age=0' in r.headers.get('set-cookie', ''), r.headers.get('set-cookie'))
    ctx.close()

    # ================= 7. 404 page title in the browser, both languages =================
    ctx = browser.new_context()
    page = ctx.new_page()
    for loc, want in (('tr', 'Sayfa bulunamadı | CarsiPazar'), ('gb', 'Page not found | CarsiPazar')):
        r = page.goto(f'{BASE}/{loc}/nope', wait_until='domcontentloaded')
        page.wait_for_selector('[data-testid="not-found"]', timeout=20000)
        check(f'/{loc}/nope: 404 status and title "{want}" in the browser', r.status == 404 and page.title() == want, (r.status, page.title()))
    ctx.close()

if __name__ == '__main__':
    main()
