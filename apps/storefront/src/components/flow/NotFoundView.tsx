'use client';

import { useEffect } from 'react';

import Link from 'next/link';

import { SITE_NAME } from '@/lib/site';
import { useLocale, useT } from '@/components/providers/Locale/LocaleProvider';

type Dept = { id: string; handle: string; name: string };

/** The 404 body. Sits inside the normal header and footer. */
export function NotFoundView({ departments }: { departments: Dept[] }) {
  const { t } = useT();
  // Next does not apply a not-found file's metadata here, so the page sets its own title once it is in the browser.
  useEffect(() => {
    document.title = `${t('notFound.metaTitle')} | ${SITE_NAME}`;
  }, [t]);
  const base = `/${useLocale()}`;
  return (
    <main className="wrap py-14 md:py-20" data-testid="not-found">
      <h1 className="display-sm">{t('notFound.title')}</h1>
      <p className="mt-3 max-w-xl text-[17px] leading-7 text-soft">{t('notFound.text')}</p>
      <form action={`${base}/categories`} method="get" role="search" className="mt-6 flex max-w-xl gap-2">
        <label htmlFor="nf-search" className="sr-only">
          {t('notFound.search')}
        </label>
        <input id="nf-search" name="query" type="search" placeholder={t('notFound.search')} className="field-input flex-1" />
        <button type="submit" className="btn btn-primary">
          {t('search.submit')}
        </button>
      </form>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href={base || '/'} className="btn btn-primary" data-testid="not-found-home">
          {t('notFound.home')}
        </Link>
        <Link href={`${base}/categories`} className="btn btn-secondary">
          {t('all.title')}
        </Link>
      </div>
      {departments.length ? (
        <nav aria-label={t('nav.departments')} className="mt-12">
          <h2 className="heading-sm mb-3">{t('nav.departments')}</h2>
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
