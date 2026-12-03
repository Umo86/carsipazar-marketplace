import { HttpTypes } from '@medusajs/types';
import { NextRequest, NextResponse } from 'next/server';

import { PROTECTED_ROUTES } from './lib/constants';
import { safeNextPath } from './lib/flow';
import { isTokenExpired } from './lib/helpers/token';

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL;
const PUBLISHABLE_API_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY;
const DEFAULT_REGION = process.env.NEXT_PUBLIC_DEFAULT_REGION || 'us';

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

const regionMapCache = {
  regionMap: new Map<string, HttpTypes.StoreRegion>(),
  regionMapUpdated: Date.now()
};

async function getRegionMap(cacheId: string) {
  const { regionMap, regionMapUpdated } = regionMapCache;

  if (!BACKEND_URL) {
    throw new Error(
      'proxy.ts: Error fetching regions. Did you set up regions in your Medusa Admin and define a MEDUSA_BACKEND_URL environment variable? Note that the variable is no longer named NEXT_PUBLIC_MEDUSA_BACKEND_URL.'
    );
  }

  if (!regionMap.keys().next().value || regionMapUpdated < Date.now() - 3600 * 1000) {
    // Plain fetch keeps the proxy free of the SDK and Next runtime imports.
    const { regions } = await fetch(`${BACKEND_URL}/store/regions`, {
      headers: {
        'x-publishable-api-key': PUBLISHABLE_API_KEY!
      },
      next: {
        revalidate: 3600,
        tags: [`regions-${cacheId}`]
      },
      cache: 'force-cache'
    }).then(async response => {
      const json = await response.json();

      if (!response.ok) {
        throw new Error(json.message);
      }

      return json;
    });

    if (!regions?.length) {
      throw new Error('No regions found. Please set up regions in your Medusa Admin.');
    }

    regions.forEach((region: HttpTypes.StoreRegion) => {
      region.countries?.forEach(c => {
        regionMapCache.regionMap.set(c.iso_2 ?? '', region);
      });
    });

    regionMapCache.regionMapUpdated = Date.now();
  }

  return regionMapCache.regionMap;
}

async function getCountryCode(
  request: NextRequest,
  regionMap: Map<string, HttpTypes.StoreRegion | number>
) {
  try {
    let countryCode;

    const vercelCountryCode = request.headers.get('x-vercel-ip-country')?.toLowerCase();

    const urlCountryCode = request.nextUrl.pathname.split('/')[1]?.toLowerCase();

    if (urlCountryCode && regionMap.has(urlCountryCode)) {
      countryCode = urlCountryCode;
    } else if (vercelCountryCode && regionMap.has(vercelCountryCode)) {
      countryCode = vercelCountryCode;
    } else if (regionMap.has(DEFAULT_REGION)) {
      countryCode = DEFAULT_REGION;
    } else if (regionMap.keys().next().value) {
      countryCode = regionMap.keys().next().value;
    }

    return countryCode;
  } catch (error) {
    if (process.env.NODE_ENV === 'development') {
      console.error(
        'proxy.ts: Error getting the country code. Did you set up regions in your Medusa Admin and define a MEDUSA_BACKEND_URL environment variable? Note that the variable is no longer named NEXT_PUBLIC_MEDUSA_BACKEND_URL.'
      );
    }
  }
}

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

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.includes('.')) {
    return NextResponse.next();
  }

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

    const locale = looksLikeLocale ? urlSegment : DEFAULT_REGION;

    if (!jwtCookie) {
      return makeAuthRedirect(request, locale, 'sessionRequired');
    }

    if (token && isTokenExpired(token)) {
      return makeAuthRedirect(request, locale, 'sessionExpired');
    }
  }

  if (looksLikeLocale && cacheIdCookie) {
    return NextResponse.next();
  }

  let response = NextResponse.next();

  if (!cacheIdCookie) {
    response.cookies.set('_medusa_cache_id', cacheId, {
      maxAge: 60 * 60 * 24
    });
  }

  const regionMap = await getRegionMap(cacheId);
  const countryCode = regionMap && (await getCountryCode(request, regionMap));
  const urlHasCountryCode = countryCode && pathname.split('/')[1].includes(countryCode);

  if (!urlHasCountryCode && countryCode) {
    const redirectPath = pathname === '/' ? '' : pathname;
    const queryString = request.nextUrl.search ? request.nextUrl.search : '';
    const redirectUrl = `${request.nextUrl.origin}/${countryCode}${redirectPath}${queryString}`;
    return NextResponse.redirect(redirectUrl, 307);
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|images|assets|png|svg|jpg|jpeg|gif|webp).*)'
  ]
};
