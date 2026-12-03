'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

import { SearchIcon } from '@/icons';
import { useLocale, useT } from '@/components/providers/Locale/LocaleProvider';

function SearchForm({ initialQuery }: { initialQuery: string }) {
  const locale = useLocale();
  const { t } = useT();
  // A plain GET form: works before hydration and the browser encodes the query.
  return (
    <form
      action={`/${locale}/categories`}
      method="get"
      role="search"
      className="relative w-full"
      data-testid="header-search"
    >
      <label htmlFor="header-search-input" className="sr-only">
        {t('search.label')}
      </label>
      <input
        id="header-search-input"
        name="query"
        type="search"
        defaultValue={initialQuery}
        placeholder={t('search.label')}
        autoComplete="off"
        className="h-11 w-full rounded-sm border border-line-strong bg-paper pl-4 pr-12 text-[15px] text-ink placeholder:text-soft focus:border-ink focus:outline-none"
      />
      <button
        type="submit"
        aria-label={t('search.submit')}
        className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center"
      >
        <SearchIcon size={20} />
      </button>
    </form>
  );
}

function WithQuery() {
  const params = useSearchParams();
  return <SearchForm initialQuery={params.get('query') || ''} />;
}

export function HeaderSearch() {
  return (
    <Suspense fallback={<SearchForm initialQuery="" />}>
      <WithQuery />
    </Suspense>
  );
}
