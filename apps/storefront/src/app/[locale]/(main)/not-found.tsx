import { Metadata } from 'next';

import { NotFoundView } from '@/components/flow/NotFoundView';
import { departments, getCategoryTree } from '@/lib/data/category-tree';

export const metadata: Metadata = {
  title: 'Page not found',
  description: 'The page you were looking for is not here.',
  robots: { index: false, follow: false }
};

export default async function NotFound() {
  const deps = departments(await getCategoryTree());
  return <NotFoundView departments={deps.map(d => ({ id: d.id, handle: d.handle, name: d.name }))} />;
}
