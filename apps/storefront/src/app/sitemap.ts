import type { MetadataRoute } from 'next';

import { getSitemapData } from '@/lib/data/sitemap';
import { getBaseUrl } from '@/lib/helpers/base-url';
import { DEFAULT_LOCALE, LOCALE_CODES, SITE_LOCALES } from '@/lib/i18n/locale';

// Pages every visitor can see without an account. Bag, checkout, account, search and the order pages are left out on purpose.
const STATIC_PATHS = ['', '/categories', '/sellers', '/sale', '/help', '/help/delivery', '/help/how-it-works', '/help/returns', '/contact', '/legal/terms', '/legal/privacy', '/legal/cookies'];

/**
 * One entry per page and language, each listing both language versions (hreflang) and x-default (the English page).
 * Addresses are absolute and come from NEXT_PUBLIC_BASE_URL. If the API cannot be reached only the fixed pages are listed.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getBaseUrl().replace(/\/+$/, '');
  const data = await getSitemapData().catch(() => ({ categories: [], products: [], shops: [] }));

  const pages: Array<{ path: string; lastModified?: string }> = [
    ...STATIC_PATHS.map((path) => ({ path })),
    ...data.categories.map((handle) => ({ path: `/categories/${encodeURIComponent(handle)}` })),
    ...data.shops.map((s) => ({ path: `/sellers/${encodeURIComponent(s.handle)}`, lastModified: s.updatedAt ?? undefined })),
    ...data.products.map((p) => ({ path: `/products/${encodeURIComponent(p.handle)}`, lastModified: p.updatedAt ?? undefined }))
  ];

  return pages.flatMap(({ path, lastModified }) => {
    const languages: Record<string, string> = {};
    for (const code of LOCALE_CODES) languages[SITE_LOCALES[code].htmlLang] = `${base}/${code}${path}`;
    languages['x-default'] = `${base}/${DEFAULT_LOCALE}${path}`;
    return LOCALE_CODES.map((code) => ({
      url: `${base}/${code}${path}`,
      ...(lastModified ? { lastModified } : {}),
      alternates: { languages }
    }));
  });
}
