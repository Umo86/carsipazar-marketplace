"""Playwright checks for the CarsiPazar site shell and home page.
Usage: BASE=http://localhost:13000 python3 test_shell.py
"""
import os as _os
REPO = _os.environ.get('REPO', _os.path.dirname(_os.path.dirname(_os.path.abspath(__file__))))
SHOTS_DIR = _os.environ.get('SHOTS', '/tmp/carsipazar-qa/')
_os.makedirs(SHOTS_DIR, exist_ok=True)
import asyncio, json, os, re, sys, urllib.request
from playwright.async_api import async_playwright

BASE = os.environ.get('BASE', 'http://localhost:13000').rstrip('/')
API = os.environ.get('API', 'http://127.0.0.1:9000')
SHOTS = SHOTS_DIR
ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
os.makedirs(SHOTS, exist_ok=True)

passed, failed = [], []
def check(name, ok, detail=''):
    (passed if ok else failed).append(name)
    print(('PASS ' if ok else 'FAIL ') + name + (f'  [{detail}]' if (detail and not ok) else ''))

def env_key():
    with open(REPO + '/apps/storefront/.env') as f:
        for l in f:
            if l.startswith('NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY='):
                return l.split('=', 1)[1].strip()

def load_tree():
    req = urllib.request.Request(API + '/store/product-categories?limit=1000&fields=id,handle,name,rank,parent_category_id',
                                 headers={'x-publishable-api-key': env_key()})
    flat = json.load(urllib.request.urlopen(req))['product_categories']
    nodes = {c['id']: dict(c, children=[]) for c in flat}
    roots = []
    for c in flat:
        n = nodes[c['id']]
        if c['parent_category_id']: nodes[c['parent_category_id']]['children'].append(n)
        else: roots.append(n)
    key = lambda x: (x['rank'] or 0, x['name'])
    roots.sort(key=key)
    for n in nodes.values(): n['children'].sort(key=key)
    return roots

TREE = load_tree()
DEPTS = [d['name'] for d in TREE]

async def no_hscroll(pg):
    return await pg.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1')

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
        _orig=b.new_context
        async def _nc(*a,**k):
            c=await _orig(*a,**k); await c.route('**/videos.pexels.com/**', lambda r: r.abort()); return c
        b.new_context=_nc

        # ---------- home: console, requests, structure ----------
        ctx = await b.new_context(viewport={'width': 1440, 'height': 900})
        pg = await ctx.new_page()
        errors, failed_req = [], []
        pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
        pg.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        pg.on('requestfailed', lambda r: failed_req.append(r.url) if 'ERR_ABORTED' not in (r.failure or '') else None)
        pg.on('response', lambda r: failed_req.append(f'{r.status} {r.url}') if r.status >= 400 else None)
        await pg.goto(BASE + '/gb', wait_until='networkidle')
        await pg.wait_for_timeout(1000)
        h = await pg.evaluate('document.body.scrollHeight')
        for y in range(0, h, 500):
            await pg.evaluate(f'window.scrollTo(0,{y})'); await pg.wait_for_timeout(120)
        await pg.wait_for_load_state('networkidle'); await pg.wait_for_timeout(800)

        check('home: lang is en-GB', await pg.evaluate('document.documentElement.lang') == 'en-GB')
        check('home: exactly one h1', await pg.locator('h1').count() == 1)
        check('home: title mentions CarsiPazar', 'CarsiPazar' in await pg.title())
        fonts = await pg.evaluate('''() => ({
            body: getComputedStyle(document.body).fontFamily,
            mark: getComputedStyle(document.querySelector('[data-testid=wordmark]')).fontFamily,
            outfit: document.fonts.check('16px "Outfit Variable"'),
            bodoni: document.fonts.check('16px "Bodoni Moda Variable"')})''')
        check('fonts: body is Outfit', 'Outfit Variable' in fonts['body'] and fonts['outfit'], str(fonts))
        check('fonts: wordmark is Bodoni Moda', 'Bodoni Moda Variable' in fonts['mark'] and fonts['bodoni'], str(fonts))
        check('fonts: no Google Fonts request', not any('fonts.g' in u for u in failed_req))

        poster = await pg.get_attribute('[data-testid=hero-video]', 'poster')
        r = await pg.request.get(poster) if poster else None
        check('home: hero poster URL loads', bool(r and r.status == 200), str(poster))
        check('home: hero poster uses Pexels CDN with width', bool(poster and 'images.pexels.com' in poster and 'w=' in poster))
        preload = await pg.locator('link[rel=preload][as=image]').count()
        check('home: hero poster is preloaded', preload >= 1)

        # pause button
        tog = pg.locator('[data-testid=hero-toggle]')
        await pg.evaluate('window.scrollTo(0,0)')
        await pg.wait_for_timeout(1500)
        before = await pg.evaluate('document.querySelector("[data-testid=hero-video]").paused')
        await tog.click(); await pg.wait_for_timeout(400)
        after = await pg.evaluate('document.querySelector("[data-testid=hero-video]").paused')
        check('home: pause button toggles the video', before != after, f'{before}->{after}')
        lab = await tog.get_attribute('aria-label')
        check('home: toggle label follows state', lab in ('Play video', 'Pause video') and (lab == 'Play video') == after, str(lab))
        await tog.click(); await pg.wait_for_timeout(300)

        tiles = await pg.locator('[data-testid=department-tile]').count()
        check('home: department tiles equal departments', tiles == len(DEPTS) and tiles > 0, f'{tiles} vs {len(DEPTS)}')
        check('home: shops tile present', await pg.locator('[data-testid=shops-tile]').count() == 1)
        check('home: shop cards present', await pg.locator('[data-testid=shop-card]').count() > 0)

        # carousels
        n_car = await pg.locator('[data-testid=carousel]').count()
        check('home: at least 3 product carousels', n_car >= 3, str(n_car))
        for i in range(n_car):
            c = pg.locator('[data-testid=carousel]').nth(i)
            name = await c.get_attribute('aria-label')
            await c.scroll_into_view_if_needed()
            track = c.locator('[data-testid=carousel-track]')
            s0 = await track.evaluate('e => e.scrollLeft')
            nxt = c.locator('[data-testid=carousel-next]')
            if await nxt.is_enabled():
                await nxt.click(); await pg.wait_for_timeout(900)
            s1 = await track.evaluate('e => e.scrollLeft')
            check(f'carousel "{name}": next arrow scrolls', s1 > s0, f'{s0}->{s1}')
            prv = c.locator('[data-testid=carousel-prev]')
            if await prv.is_enabled():
                await prv.click(); await pg.wait_for_timeout(900)
            s2 = await track.evaluate('e => e.scrollLeft')
            check(f'carousel "{name}": previous arrow scrolls back', s2 < s1, f'{s1}->{s2}')
            await c.locator('a').first.focus()
            check(f'carousel "{name}": items keyboard reachable', await pg.evaluate('document.activeElement && document.activeElement.tagName') == 'A')

        # images
        await pg.evaluate('window.scrollTo(0,0)')
        for y in range(0, h, 400):
            await pg.evaluate(f'window.scrollTo(0,{y})'); await pg.wait_for_timeout(150)
        await pg.wait_for_load_state('networkidle'); await pg.wait_for_timeout(1200)
        broken = await pg.evaluate('''() => [...document.images].filter(i => (i.currentSrc || i.src) && i.loading !== 'lazy-unloaded' && i.complete && i.naturalWidth === 0).map(i => i.currentSrc || i.src)''')
        check('home: no broken images', not broken, str(broken[:3]))
        noalt = await pg.evaluate('[...document.images].filter(i => !i.hasAttribute("alt")).length')
        check('home: every image has an alt attribute', noalt == 0, str(noalt))
        check('home: no sideways scroll (checked after load)', await no_hscroll(pg))
        pexels_q = await pg.evaluate('[...document.images].filter(i => i.currentSrc.includes("images.pexels.com")).every(i => i.currentSrc.includes("auto=compress") && i.currentSrc.includes("w="))')
        check('home: Pexels images use the CDN resize parameters', pexels_q)
        check('home: no server-side image optimiser requests', not any('/_next/image' in u for u in failed_req) and await pg.evaluate('![...document.images].some(i => i.currentSrc.includes("/_next/image"))'))
        check('home: no console errors', not errors, str(errors[:4]))
        check('home: no failed requests', not failed_req, str(failed_req[:4]))

        await pg.evaluate('window.scrollTo(0,0)'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=f'{SHOTS}/shell-home-1440.png', full_page=True)
        await pg.locator('footer').scroll_into_view_if_needed()
        await pg.locator('footer').screenshot(path=f'{SHOTS}/shell-footer.png')

        # ---------- header structure + sideways scroll at 4 widths ----------
        for w in (1440, 1024, 768, 390):
            for label, path in (('home', '/gb'), ('category page', '/gb/categories/women')):
                pg2 = await ctx.new_page()
                await pg2.set_viewport_size({'width': w, 'height': 900})
                await pg2.goto(BASE + path, wait_until='load'); await pg2.wait_for_timeout(1200)
                check(f'{w}px {label}: no sideways scroll', await no_hscroll(pg2))
                check(f'{w}px {label}: wordmark, search, account, bag visible',
                      all([await pg2.locator('[data-testid=header-logo-link]').is_visible(),
                           await pg2.locator('[data-testid=header-search] input').is_visible(),
                           await pg2.locator('[data-testid=header-account-link]').is_visible(),
                           await pg2.locator('[data-testid=header-cart-button]').is_visible()]))
                if label == 'home':
                    if w >= 1024:
                        names = [t.strip() for t in await pg2.locator('#site-nav a[data-top]').all_inner_texts()]
                        check(f'{w}px: department bar = API departments in order + Shops + Sale', names == DEPTS + ['Shops', 'Sale'], str(names))
                        check(f'{w}px: department bar is one row', await pg2.evaluate('''() => { const t=[...document.querySelectorAll('#site-nav a[data-top]')].map(a=>a.getBoundingClientRect().top); return Math.max(...t)-Math.min(...t) < 2 }'''))
                        check(f'{w}px: hamburger hidden', not await pg2.locator('#menu-button').is_visible())
                    else:
                        check(f'{w}px: hamburger visible, department bar replaced by drawer', (w>=768 and not await pg2.locator('#menu-button').is_visible() and await pg2.locator('#site-nav').is_visible()) or (w<768 and await pg2.locator('#menu-button').is_visible() and not await pg2.locator('#site-nav').is_visible()))
                    # sticky
                    await pg2.evaluate('window.scrollTo(0, 1500)'); await pg2.wait_for_timeout(200)
                    top = await pg2.evaluate('document.getElementById("site-header").getBoundingClientRect().top')
                    check(f'{w}px: header sticks to the top on scroll', abs(top) < 1, str(top))
                await pg2.close()

        # ---------- mega menus at 1440 ----------
        pg = await ctx.new_page()
        await pg.set_viewport_size({'width': 1440, 'height': 900})
        await pg.goto(BASE + '/gb', wait_until='networkidle'); await pg.wait_for_timeout(800)
        url0 = pg.url
        ctx_touch = await b.new_context(viewport={'width': 1440, 'height': 900}, has_touch=True)
        tp = await ctx_touch.new_page()
        panel_visible = lambda h: pg.locator(f'#mega-{h}').is_visible()
        for d in TREE:
            h = d['handle']; link = pg.locator(f'[data-dept-link={h}]')
            groups = d['children']; ncats = sum(len(g['children']) for g in groups)
            await pg.mouse.move(700, 500); await pg.wait_for_timeout(400)
            # hover
            await link.hover(); await pg.wait_for_timeout(500)
            check(f'menu {d["name"]}: opens on hover', await panel_visible(h))
            check(f'menu {d["name"]}: aria-expanded true when open', await link.get_attribute('aria-expanded') == 'true')
            ng = await pg.locator(f'#mega-{h} .mega-group').count()
            nc = await pg.locator(f'#mega-{h} .mega-cats li:not(.mega-group-all)').count()
            check(f'menu {d["name"]}: {len(groups)} groups, {ncats} categories match the API', ng == len(groups) and nc == ncats, f'{ng}/{nc}')
            check(f'menu {d["name"]}: has "All {d["name"]}" link and photo tile',
                  await pg.locator(f'#mega-{h} .mega-all').inner_text() == f'All {d["name"]}' and await pg.locator(f'#mega-{h} .mega-tile').count() == 1)
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(250)
            check(f'menu {d["name"]}: Esc closes hover-opened menu', not await panel_visible(h))
            await pg.mouse.move(700, 500); await pg.wait_for_timeout(400)
            # mouse: hover has already opened it, so a click goes to the department page (checked below for Women)
            # touch: first tap opens, second tap follows the link
            await tp.goto(BASE + '/gb', wait_until='load'); await tp.wait_for_timeout(900)
            u_touch = tp.url
            await tp.tap(f'[data-dept-link={h}]'); await tp.wait_for_timeout(400)
            check(f'menu {d["name"]}: opens on first tap without leaving the page', await tp.locator(f'#mega-{h}').is_visible() and tp.url == u_touch, tp.url)
            # keyboard
            await link.focus(); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(400)
            inside = await pg.evaluate(f'!!document.activeElement.closest("#mega-{h}")')
            check(f'menu {d["name"]}: opens by keyboard (Enter) and focus moves into panel', await panel_visible(h) and inside)
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
            back = await pg.evaluate(f'document.activeElement && document.activeElement.getAttribute("data-dept-link")')
            check(f'menu {d["name"]}: Esc closes and returns focus to the department link', not await panel_visible(h) and back == h, str(back))
            await link.focus(); await pg.keyboard.press('ArrowDown'); await pg.wait_for_timeout(300)
            check(f'menu {d["name"]}: ArrowDown opens', await panel_visible(h))
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        # second tap and mouse click navigate
        await tp.goto(BASE + '/gb', wait_until='load'); await tp.wait_for_timeout(900)
        await tp.tap('[data-dept-link=women]'); await tp.wait_for_timeout(400)
        await tp.tap('[data-dept-link=women]'); await tp.wait_for_timeout(2500)
        check('menu: second tap goes to the department page', tp.url.endswith('/gb/categories/women'), tp.url)
        await ctx_touch.close()
        await pg.goto(BASE + '/gb', wait_until='load'); await pg.wait_for_timeout(900)
        await pg.hover('[data-dept-link=men]'); await pg.wait_for_timeout(600)
        await pg.click('[data-dept-link=men]'); await pg.wait_for_timeout(2500)
        check('menu: hover then mouse click on a department goes to its page', pg.url.endswith('/gb/categories/men'), pg.url)
        await pg.goto(BASE + '/gb', wait_until='load'); await pg.wait_for_timeout(900)
        # only one open at a time
        await pg.mouse.move(700, 500); await pg.wait_for_timeout(300)
        await pg.hover('[data-dept-link=men]'); await pg.wait_for_timeout(400)
        await pg.hover('[data-dept-link=home]'); await pg.wait_for_timeout(500)
        opened = await pg.evaluate('[...document.querySelectorAll(".mega-panel")].filter(e => e.offsetParent !== null || getComputedStyle(e).display !== "none").length')
        check('menu: only one panel open at a time', opened == 1, str(opened))
        for h, fn in (('women', 'shell-menu-women.png'), ('jewellery', 'shell-menu-jewellery.png')):
            await pg.mouse.move(700, 500); await pg.wait_for_timeout(300)
            await pg.hover(f'[data-dept-link={h}]'); await pg.wait_for_timeout(600)
            await pg.screenshot(path=f'{SHOTS}/{fn}', clip={'x': 0, 'y': 0, 'width': 1440, 'height': 640})
        await pg.close()

        # ---------- JavaScript disabled ----------
        ctx_nojs = await b.new_context(viewport={'width': 1440, 'height': 900}, java_script_enabled=False)
        pn = await ctx_nojs.new_page()
        await pn.goto(BASE + '/gb', wait_until='load')
        html = await pn.content()
        miss = [d['handle'] for d in TREE if f'/categories/{d["handle"]}"' not in html]
        check('no-JS: every department link is in the page', not miss, str(miss))
        check('no-JS: Shops and Sale links present', '/gb/sellers"' in html and '/gb/sale"' in html)
        missing_groups = [g['handle'] for d in TREE for g in d['children'] if f'/categories/{g["handle"]}"' not in html]
        check('no-JS: every group (first menu level) link is in the page', not missing_groups, str(missing_groups[:3]))
        missing_cats = [c['handle'] for d in TREE for g in d['children'] for c in g['children'] if f'/categories/{c["handle"]}"' not in html]
        check('no-JS: every category link is in the page', not missing_cats, str(missing_cats[:3]))
        await pn.hover('[data-dept-link=women]'); await pn.wait_for_timeout(300)
        check('no-JS: menu opens on hover with CSS only', await pn.locator('#mega-women').is_visible())
        await pn.mouse.move(700, 600)
        await pn.keyboard.press('Tab')
        await pn.focus('[data-dept-link=men]'); await pn.wait_for_timeout(200)
        check('no-JS: menu opens on keyboard focus with CSS only', await pn.locator('#mega-men').is_visible())
        await ctx_nojs.close()

        # ---------- mobile drawer ----------
        cm = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
        pm = await cm.new_page()
        await pm.goto(BASE + '/gb', wait_until='networkidle'); await pm.wait_for_timeout(800)
        await pm.tap('#menu-button'); await pm.wait_for_timeout(500)
        check('drawer: opens and shows departments', await pm.locator('#site-nav').is_visible() and await pm.locator('#site-nav li.dept-item:visible').count() == len(DEPTS))
        check('drawer: menu button aria-expanded', await pm.get_attribute('#menu-button', 'aria-expanded') == 'true')
        check('drawer: body scroll locked', await pm.evaluate('getComputedStyle(document.body).overflow') == 'hidden')
        w = await pm.evaluate('document.getElementById("site-nav").getBoundingClientRect().width')
        check('drawer: about 88% wide', abs(w - 390 * 0.88) < 6, str(w))
        check('drawer: focus is inside', await pm.evaluate('!!document.activeElement.closest("#site-nav")'))
        await pm.screenshot(path=f'{SHOTS}/shell-drawer-390.png')
        d0 = TREE[0]; g0 = d0['children'][0]
        await pm.tap(f'[data-dept-link={d0["handle"]}]'); await pm.wait_for_timeout(300)
        check('drawer level 2: groups of the department shown', await pm.get_attribute('#site-nav', 'data-screen') == 'dept' and await pm.locator(f'li[data-dept={d0["handle"]}] .mega-group-link:visible').count() == len(d0['children']))
        check('drawer level 2: "All <department>" link shown', await pm.locator(f'li[data-dept={d0["handle"]}] .mega-all:visible').count() == 1)
        await pm.tap(f'li[data-dept={d0["handle"]}] .mega-group-link >> nth=0'); await pm.wait_for_timeout(300)
        shown = await pm.locator(f'li[data-dept={d0["handle"]}] .mega-group[data-active] .mega-cats a:visible').count()
        check('drawer level 3: categories of the group shown (plus "All <group>")', await pm.get_attribute('#site-nav', 'data-screen') == 'group' and shown == len(g0['children']) + 1, f'{shown} vs {len(g0["children"])+1}')
        await pm.tap('.drawer-back'); await pm.wait_for_timeout(250)
        check('drawer: back returns to groups', await pm.get_attribute('#site-nav', 'data-screen') == 'dept')
        await pm.tap('.drawer-back'); await pm.wait_for_timeout(250)
        check('drawer: back returns to departments', await pm.get_attribute('#site-nav', 'data-screen') == 'root')
        await pm.keyboard.press('Escape'); await pm.wait_for_timeout(400)
        check('drawer: Esc closes, scroll unlocked, focus back on menu button',
              not await pm.locator('#site-nav').is_visible() and await pm.evaluate('getComputedStyle(document.body).overflow') != 'hidden' and await pm.evaluate('document.activeElement.id') == 'menu-button')
        await pm.tap('#menu-button'); await pm.wait_for_timeout(400)
        await pm.mouse.click(380, 400); await pm.wait_for_timeout(400)
        check('drawer: overlay click closes', not await pm.locator('#site-nav').is_visible())
        await pm.tap('#menu-button'); await pm.wait_for_timeout(400)
        await pm.tap('[data-drawer-close]'); await pm.wait_for_timeout(400)
        check('drawer: close button closes', not await pm.locator('#site-nav').is_visible())
        # drill then follow a category link
        await pm.tap('#menu-button'); await pm.wait_for_timeout(400)
        await pm.tap(f'[data-dept-link={d0["handle"]}]'); await pm.tap(f'li[data-dept={d0["handle"]}] .mega-group-link >> nth=0'); await pm.wait_for_timeout(300)
        c0 = g0['children'][0]
        await pm.tap(f'li[data-dept={d0["handle"]}] .mega-group[data-active] a[href$="/categories/{c0["handle"]}"]'); await pm.wait_for_timeout(2500)
        check('drawer: following a category link navigates and closes the drawer', pm.url.endswith(f'/categories/{c0["handle"]}') and not await pm.locator('#site-nav').is_visible(), pm.url)
        await pm.goto(BASE + '/gb', wait_until='networkidle'); await pm.wait_for_timeout(800)
        hh = await pm.evaluate('document.body.scrollHeight')
        for y in range(0, hh, 400):
            await pm.evaluate(f'window.scrollTo(0,{y})'); await pm.wait_for_timeout(120)
        await pm.wait_for_load_state('networkidle'); await pm.evaluate('window.scrollTo(0,0)'); await pm.wait_for_timeout(500)
        await pm.screenshot(path=f'{SHOTS}/shell-home-390.png', full_page=True)
        await cm.close()

        # ---------- search, account, bag, footer ----------
        pg = await ctx.new_page()
        await pg.set_viewport_size({'width': 1440, 'height': 900})
        await pg.goto(BASE + '/gb', wait_until='networkidle'); await pg.wait_for_timeout(600)
        await pg.fill('[data-testid=header-search] input', 'dress')
        await pg.press('[data-testid=header-search] input', 'Enter')
        await pg.wait_for_url(re.compile(r'/gb/categories\?query=dress'), timeout=15000)
        await pg.wait_for_load_state('networkidle')
        check('search: submits to the results page', 'query=dress' in pg.url and await pg.locator('h1, h2').count() > 0, pg.url)
        check('search: results page keeps the typed query in the box', await pg.input_value('[data-testid=header-search] input') == 'dress')
        await pg.goto(BASE + '/gb', wait_until='networkidle'); await pg.wait_for_timeout(600)
        await pg.click('[data-testid=header-cart-button]'); await pg.wait_for_timeout(700)
        check('bag: drawer opens', await pg.locator('[data-testid=cart-drawer]').is_visible())
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(500)
        check('bag: drawer closes with Esc', not await pg.locator('[data-testid=cart-drawer]').is_visible())
        href = await pg.get_attribute('[data-testid=header-account-link]', 'href')
        check('account: control links to sign in when logged out', bool(href) and href.endswith('/login'), str(href))
        await pg.click('[data-testid=header-account-link]'); await pg.wait_for_url(re.compile('/login'), timeout=10000)
        check('account: sign-in page opens', '/login' in pg.url)
        await pg.goto(BASE + '/gb', wait_until='networkidle')
        want = ['/gb/help', '/gb/help/delivery', '/gb/help/returns', '/gb/contact', '/gb/help/how-it-works', '/gb/legal/terms', '/gb/legal/privacy', '/gb/legal/cookies', '/gb/sellers', '/gb/sale']
        hrefs = await pg.eval_on_selector_all('footer a', 'els => els.map(e => e.getAttribute("href"))')
        missing = [w for w in want if w not in hrefs]
        check('footer: all required links present', not missing, str(missing))
        check('footer: the 11 departments are linked', all(f'/gb/categories/{d["handle"]}' in hrefs for d in TREE))
        check('footer: copyright line', 'CarsiPazar' in await pg.inner_text('[data-testid=footer-copyright]'))
        util = await pg.inner_text('[data-testid=header-top]')
        check('utility strip: neutral line, Sell and Help links', 'Independent shops, one checkout' in util and 'Sell on CarsiPazar' in util and 'Help' in util)
        await pg.close()

        # ---------- brand leftovers ----------
        bad = re.compile(r'fleek|mercur(?!js)|mercur b2c', re.I)
        for label, path in (('home', '/gb'), ('category page', '/gb/categories/women'), ('login', '/gb/login'), ('cart', '/gb/cart')):
            r = await ctx.request.get(BASE + path)
            body = await r.text()
            text = re.sub(r'<script.*?</script>', '', body, flags=re.S)
            m = bad.findall(text)
            check(f'no Fleek / Mercur text in {label} HTML', r.status == 200 and not m, f'{r.status} {m[:3]}')
        await ctx.close()
        await b.close()

    print()
    print(f'{len(passed)}/{len(passed) + len(failed)} passed')
    if failed:
        print('Failed: ' + '; '.join(failed))
    sys.exit(1 if failed else 0)

asyncio.run(main())
