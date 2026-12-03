'use client';

import Link from 'next/link';

import { useLocale, useT } from '@/components/providers/Locale/LocaleProvider';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useT();
  const base = `/${useLocale()}`;
  return (
    <main className="wrap py-16 md:py-24" data-testid="error-page">
      <h1 className="display-sm">{t('error.title')}</h1>
      <p className="mt-3 max-w-xl text-[17px] leading-7 text-soft">{t('error.text')}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={() => reset()} className="btn btn-primary" data-testid="error-retry">
          {t('error.retry')}
        </button>
        <Link href={base} className="btn btn-secondary">
          {t('notFound.home')}
        </Link>
        <Link href={`${base}/categories`} className="btn btn-secondary">
          {t('all.title')}
        </Link>
      </div>
    </main>
  );
}
