'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

type Dept = { id: string; handle: string; name: string };

/** The 404 body. Sits inside the normal header and footer. */
export function NotFoundView({ departments }: { departments: Dept[] }) {
  const locale = (usePathname() || '').split('/')[1] || 'gb';
  const base = /^[a-z]{2}$/i.test(locale) ? `/${locale}` : '';
  return (
    <main className="wrap py-14 md:py-20" data-testid="not-found">
      <h1 className="display-sm">We could not find that page</h1>
      <p className="mt-3 max-w-xl text-[17px] leading-7 text-soft">It may have moved, or the address may have a typo. Try one of these instead.</p>
      <form action={`${base}/categories`} method="get" role="search" className="mt-6 flex max-w-xl gap-2">
        <label htmlFor="nf-search" className="sr-only">
          Search products and shops
        </label>
        <input id="nf-search" name="query" type="search" placeholder="Search products and shops" className="field-input flex-1" />
        <button type="submit" className="btn btn-primary">
          Search
        </button>
      </form>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href={base || '/'} className="btn btn-primary" data-testid="not-found-home">
          Go to the home page
        </Link>
        <Link href={`${base}/categories`} className="btn btn-secondary">
          All products
        </Link>
      </div>
      {departments.length ? (
        <nav aria-label="Departments" className="mt-12">
          <h2 className="heading-sm mb-3">Departments</h2>
          <ul className="flex flex-wrap gap-2">
            {departments.map(d => (
              <li key={d.id}>
                <Link href={`${base}/categories/${d.handle}`} className="inline-flex min-h-[44px] items-center border border-line-strong px-4 hover:border-ink">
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
