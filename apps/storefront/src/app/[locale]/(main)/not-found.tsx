import { Suspense } from 'react';

import { headers } from 'next/headers';

import { NotFoundView } from '@/components/flow/NotFoundView';
import { departments, getCategoryTree } from '@/lib/data/category-tree';
import { localizeTree } from '@/lib/i18n/catalogue';
import { DEFAULT_LOCALE, isSiteLocale } from '@/lib/i18n/locale';

// A 404 gets no route params, so the proxy passes the language in a request header.
const currentLocale = async () => {
  const value = (await headers()).get('x-site-locale') ?? '';
  return isSiteLocale(value) ? value : DEFAULT_LOCALE;
};

export default function NotFound() {
  return (
    <Suspense fallback={null}>
      <NotFoundContent />
    </Suspense>
  );
}

async function NotFoundContent() {
  const deps = departments(localizeTree(await getCategoryTree(), await currentLocale()));
  return <NotFoundView departments={deps.map(d => ({ id: d.id, handle: d.handle, name: d.name }))} />;
}
