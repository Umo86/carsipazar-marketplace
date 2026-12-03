import type { Metadata } from 'next';

import { getBaseUrl } from '@/lib/helpers/base-url';
import { buildHreflangAlternates } from '@/lib/helpers/hreflang';

import { getMessages } from './server';
import type { MessageKey } from './translate';

/**
 * Metadata for a page whose title (and optionally description) are plain dictionary keys:
 * translated title, self canonical, hreflang alternates (en-GB, tr, x-default).
 */
export async function pageMetadata(
  params: Promise<{ locale: string }>,
  opts: { title: MessageKey; description?: MessageKey; path: string; noindex?: boolean }
): Promise<Metadata> {
  const { locale } = await params;
  const { t } = getMessages(locale);
  return {
    title: t(opts.title),
    ...(opts.description ? { description: t(opts.description) } : {}),
    ...(opts.noindex ? { robots: { index: false, follow: false } } : {}),
    alternates: buildHreflangAlternates({ baseUrl: getBaseUrl(), path: opts.path, locale })
  };
}
