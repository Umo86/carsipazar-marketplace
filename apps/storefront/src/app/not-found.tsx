import { Metadata } from 'next';

import { Footer } from '@/components/organisms/Footer/Footer';
import { Header } from '@/components/organisms/Header/Header';
import { NotFoundView } from '@/components/flow/NotFoundView';
import { departments, getCategoryTree } from '@/lib/data/category-tree';

export const metadata: Metadata = {
  title: 'Page not found',
  description: 'The page you were looking for is not here.',
  robots: { index: false, follow: false }
};

export default async function NotFound() {
  const deps = departments(await getCategoryTree());
  const locale = process.env.NEXT_PUBLIC_DEFAULT_REGION || 'gb';
  return (
    <>
      <Header locale={locale} />
      <NotFoundView departments={deps.map(d => ({ id: d.id, handle: d.handle, name: d.name }))} />
      <Footer locale={locale} />
    </>
  );
}
