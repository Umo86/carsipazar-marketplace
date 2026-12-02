import { Metadata } from 'next';
import Link from 'next/link';

import { Wordmark } from '@/components/atoms/Wordmark/Wordmark';
import { departments, getCategoryTree } from '@/lib/data/category-tree';

export const metadata: Metadata = {
  title: 'Page not found',
  description: 'The page you were looking for is not here.'
};

export default async function NotFound() {
  const tree = await getCategoryTree();
  const deps = departments(tree);
  return (
    <main className="wrap py-16 md:py-24" data-testid="not-found">
      <Link href="/" aria-label="CarsiPazar home" className="inline-block">
        <Wordmark className="text-[22px]" />
      </Link>
      <h1 className="display-sm mt-10">We could not find that page</h1>
      <p className="mt-3 max-w-xl text-[17px] leading-7 text-soft">
        It may have moved, or the address may have a typo. Try one of these instead.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/" className="btn btn-primary" data-testid="not-found-home">
          Go to the home page
        </Link>
        <Link href="/categories" className="btn btn-secondary">
          All products
        </Link>
      </div>
      {deps.length ? (
        <nav aria-label="Departments" className="mt-12">
          <h2 className="heading-sm mb-3">Departments</h2>
          <ul className="flex flex-wrap gap-2">
            {deps.map((d) => (
              <li key={d.id}>
                <Link href={`/categories/${d.handle}`} className="inline-flex min-h-[44px] items-center border border-line-strong px-4 hover:border-ink">
                  {d.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </main>
  );
}
