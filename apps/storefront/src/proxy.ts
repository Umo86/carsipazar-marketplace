import { NextRequest, NextResponse } from 'next/server';

import { PROTECTED_ROUTES } from './lib/constants';
import { safeNextPath } from './lib/flow';
import { isTokenExpired } from './lib/helpers/token';
import { DEFAULT_LOCALE, isSiteLocale } from './lib/i18n/locale';

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL;
const PUBLISHABLE_API_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY;

const makeAuthRedirect = (
  req: NextRequest,
  locale: string,
  reason: 'sessionRequired' | 'sessionExpired'
) => {
  const redirectUrl = new URL(`/${locale}/login`, req.url);

  redirectUrl.searchParams.set(reason, 'true');
  const wanted = req.nextUrl.pathname + req.nextUrl.search;
  const safe = safeNextPath(wanted);
  if (safe) redirectUrl.searchParams.set('next', safe);

  const response = NextResponse.redirect(redirectUrl);

  if (reason === 'sessionExpired') {
    response.cookies.delete('_medusa_jwt');
  }

  return response;
};

type HandleKind = 'products' | 'categories' | 'sellers';

const HANDLE_LOOKUP: Record<HandleKind, { path: string; key: string }> = {
  products: { path: '/store/products', key: 'products' },
  categories: { path: '/store/product-categories', key: 'product_categories' },
  sellers: { path: '/store/sellers', key: 'sellers' }
};

// Small in-memory answer cache: known handles for 5 minutes, unknown ones for 30 seconds.
const handleCache = new Map<string, { known: boolean; until: number }>();

async function handleExists(kind: HandleKind, rawHandle: string): Promise<boolean> {
  let handle: string;
  try {
    handle = decodeURIComponent(rawHandle);
  } catch {
    return false;
  }
  if (!/^[a-z0-9][a-z0-9-]{0,199}$/i.test(handle)) return false;

  const cacheKey = `${kind}:${handle}`;
  const hit = handleCache.get(cacheKey);
  if (hit && hit.until > Date.now()) return hit.known;

  try {
    const { path, key } = HANDLE_LOOKUP[kind];
    const r = await fetch(`${BACKEND_URL}${path}?handle=${encodeURIComponent(handle)}&fields=id&limit=1`, {
      headers: { 'x-publishable-api-key': PUBLISHABLE_API_KEY! },
      cache: 'no-store'
    });
    if (!r.ok) return true;
    const json = await r.json();
    const known = Array.isArray(json?.[key]) && json[key].length > 0;
    if (handleCache.size > 5000) handleCache.clear();
    handleCache.set(cacheKey, { known, until: Date.now() + (known ? 300_000 : 30_000) });
    return known;
  } catch {
    return true;
  }
}

// Rewrite to a path that no route matches, so the site's own 404 page is served with a 404 status.
// Behind the reverse proxy the request arrives marked as https (X-Forwarded-Proto), but `next start`
// itself listens on plain http. A rewrite whose scheme differs from the server's own is treated as an
// external address and fetched over TLS, which fails with a 500. So the target keeps the request's
// host and is forced to http, which makes it an internal rewrite.
function rewriteToNotFound(request: NextRequest, locale: string) {
  const target = request.nextUrl.clone();
  target.protocol = 'http:';
  target.pathname = `/${locale}/page-not-found`;
  target.search = '';
  return NextResponse.rewrite(target);
}

// Owner's private checkout pass. `?checkout_pass=<value>` on any page stores the value in an httpOnly cookie and
// bounces to the same address without the parameter; `?checkout_pass=off` removes the cookie. The value is never
// logged, never put in a page and never readable by browser scripts. The storefront cannot tell whether it is the
// right pass: only the API decides, and it answers 403 when it is not.
const CHECKOUT_PASS_COOKIE = '_cp_checkout_pass';
const CHECKOUT_PASS_PARAM = 'checkout_pass';

function handleCheckoutPass(request: NextRequest): NextResponse | null {
  const { searchParams } = request.nextUrl;
  if (!searchParams.has(CHECKOUT_PASS_PARAM)) return null;

  // A "+" typed straight into a link arrives as a space; a pass never holds a real space, so read it back as "+".
  const raw = (searchParams.get(CHECKOUT_PASS_PARAM) ?? '').replace(/ /g, '+');
  searchParams.delete(CHECKOUT_PASS_PARAM);
  const query = searchParams.toString();
  // Same path and query, minus the pass, on whatever address the request came in on. Next turns a redirect to the
  // request's own host into the address the visitor used (Host / X-Forwarded-Host), so it never names localhost
  // behind the reverse proxy.
  const target = request.nextUrl.clone();
  target.search = query ? `?${query}` : '';
  const response = NextResponse.redirect(target, 307);
  response.headers.set('Cache-Control', 'no-store');
  response.headers.set('Referrer-Policy', 'no-referrer');

  // `next start` listens on plain http behind the reverse proxy, which says what the visitor used.
  const proto = (request.headers.get('x-forwarded-proto') || request.nextUrl.protocol).split(',')[0].trim().replace(/:$/, '').toLowerCase();
  const secure = proto === 'https';

  if (raw === 'off') {
    response.cookies.set(CHECKOUT_PASS_COOKIE, '', { maxAge: 0, path: '/', httpOnly: true, sameSite: 'lax', secure });
  } else if (raw && raw.length <= 256 && /^[\x21-\x7e]+$/.test(raw)) {
    // Header-safe printable characters only: the value is sent on as an HTTP header.
    response.cookies.set(CHECKOUT_PASS_COOKIE, raw, { maxAge: 60 * 60 * 24 * 30, path: '/', httpOnly: true, sameSite: 'lax', secure });
  }
  return response;
}

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.includes('.')) {
    return NextResponse.next();
  }

  const passResponse = handleCheckoutPass(request);
  if (passResponse) return passResponse;

  const { pathname } = request.nextUrl;
  const cacheIdCookie = request.cookies.get('_medusa_cache_id');
  const cacheId = cacheIdCookie?.value || crypto.randomUUID();

  const urlSegment = pathname.split('/')[1];
  const looksLikeLocale = /^[a-z]{2}$/i.test(urlSegment || '');

  // /GB/... -> /gb/...
  if (looksLikeLocale && urlSegment !== urlSegment.toLowerCase()) {
    const fixed = request.nextUrl.clone();
    fixed.pathname = pathname.replace(/^\/[^/]+/, `/${urlSegment.toLowerCase()}`);
    return NextResponse.redirect(fixed, 308);
  }

  // "/" and anything without a valid locale goes to the default locale, keeping path and query.
  // A two-letter first segment that is not a site locale (/de/..., /xx/...) is dropped.
  if (!isSiteLocale(urlSegment)) {
    const rest = looksLikeLocale ? pathname.replace(/^\/[^/]+/, '') : pathname;
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = `/${DEFAULT_LOCALE}${rest === '/' ? '' : rest}`;
    return NextResponse.redirect(redirectUrl, 307);
  }

  const pathnameWithoutLocale = looksLikeLocale ? pathname.replace(/^\/[^/]+/, '') : pathname;

  // Order pages: look the order up before anything streams, so an unknown id is a real 404.
  const orderMatch = pathname.match(/^\/([a-z]{2})\/(?:order\/([^/]+)\/confirmed|user\/orders\/([^/]+))\/?$/);
  const orderId = orderMatch ? orderMatch[2] || orderMatch[3] : null;
  if (orderMatch && orderId) {
    const jwt = request.cookies.get('_medusa_jwt')?.value;
    if (!(!jwt && pathname.includes('/user/'))) {
      let known = false;
      if (/^og_[A-Za-z0-9]+$/.test(orderId)) {
        try {
          const snap = request.cookies.get('_cp_last_order')?.value;
          if (snap && JSON.parse(snap).id === orderId) known = true;
        } catch {}
        if (!known && jwt) {
          try {
            const r = await fetch(`${BACKEND_URL}/store/order-groups/${orderId}`, {
              headers: { 'x-publishable-api-key': PUBLISHABLE_API_KEY!, authorization: `Bearer ${jwt}` },
              cache: 'no-store'
            });
            known = r.ok;
          } catch {}
        }
      }
      if (!known) {
        return rewriteToNotFound(request, orderMatch[1]);
      }
    }
  }

  // Product, category and shop pages: check the handle before anything streams, so an unknown one is a
  // real 404 status and not a 200 page that says "not found". If the API cannot be reached, let it through.
  const catalogueMatch = pathname.match(/^\/([a-z]{2})\/(products|categories|sellers)\/([^/]+)\/?$/);
  if (catalogueMatch && !(await handleExists(catalogueMatch[2] as HandleKind, catalogueMatch[3]))) {
    return rewriteToNotFound(request, catalogueMatch[1]);
  }

  const isProtectedRoute = PROTECTED_ROUTES.some(route => pathnameWithoutLocale.startsWith(route));

  if (isProtectedRoute) {
    const jwtCookie = request.cookies.get('_medusa_jwt');
    const token = jwtCookie?.value;

    const locale = isSiteLocale(urlSegment) ? urlSegment : DEFAULT_LOCALE;

    if (!jwtCookie) {
      return makeAuthRedirect(request, locale, 'sessionRequired');
    }

    if (token && isTokenExpired(token)) {
      return makeAuthRedirect(request, locale, 'sessionExpired');
    }
  }

  // First segment is a SITE LOCALE ("gb" English, "tr" Turkish; both serve the UK region). It is never
  // chosen from the browser language or the visitor's country.
  if (isSiteLocale(urlSegment)) {
    // Lets pages that get no params (the 404) know the language for their title.
    const forwarded = new Headers(request.headers);
    forwarded.set('x-site-locale', urlSegment);
    const response = NextResponse.next({ request: { headers: forwarded } });
    if (!cacheIdCookie) {
      response.cookies.set('_medusa_cache_id', cacheId, { maxAge: 60 * 60 * 24 });
    }
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|images|assets|png|svg|jpg|jpeg|gif|webp).*)'
  ]
};
