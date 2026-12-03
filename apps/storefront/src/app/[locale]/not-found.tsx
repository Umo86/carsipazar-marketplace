import { Suspense } from 'react';

import type { Metadata } from 'next';
import { headers } from 'next/headers';

import { NotFoundView } from '@/components/flow/NotFoundView';
import { Footer } from '@/components/organisms/Footer/Footer';
import { Header } from '@/components/organisms/Header/Header';
import { departments, getCategoryTree } from '@/lib/data/category-tree';
import { localizeTree } from '@/lib/i18n/catalogue';
import { DEFAULT_LOCALE, isSiteLocale } from '@/lib/i18n/locale';
import { getMessages } from '@/lib/i18n/server';

// 404 for pages outside the (main) group. No metadata here: Next does not apply a not-found file's metadata under
// this layout, so NotFoundView sets the translated title in the browser. The proxy sends the locale as a request header.
const currentLocale = async () => {
  const value = (await headers()).get('x-site-locale') ?? '';
  return isSiteLocale(value) ? value : DEFAULT_LOCALE;
};

export async function generateMetadata(): Promise<Metadata> {
  const { t } = getMessages(await currentLocale());
  return { title: t('notFound.metaTitle'), description: t('notFound.metaDesc'), robots: { index: false, follow: false } };
}

export default function NotFound() {
  return (
    <Suspense fallback={null}>
      <NotFoundContent />
    </Suspense>
  );
}

async function NotFoundContent() {
  const locale = await currentLocale();
  const deps = departments(localizeTree(await getCategoryTree(), locale));
  return (
    <>
      <Header locale={locale} />
      <NotFoundView departments={deps.map(d => ({ id: d.id, handle: d.handle, name: d.name }))} />
      <Footer locale={locale} />
    </>
  );
}
