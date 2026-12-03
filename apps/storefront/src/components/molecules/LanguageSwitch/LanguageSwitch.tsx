'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

import { LocaleFlag } from '@/components/atoms/Flag/Flag';
import { useLocale, useT } from '@/components/providers/Locale/LocaleProvider';
import { LOCALE_CODES, SITE_LOCALES, htmlLangOf, type SiteLocale } from '@/lib/i18n/locale';
import { cn } from '@/lib/utils';

function hrefFor(target: SiteLocale, pathname: string | null, search: string) {
  const rest = (pathname || '').replace(/^\/[^/]+/, '');
  return `/${target}${rest === '/' ? '' : rest}${search ? `?${search}` : ''}`;
}

function Switch({ pathname, search, className, testId }: { pathname: string | null; search: string; className?: string; testId: string }) {
  const locale = useLocale();
  const { t } = useT();
  return (
    <nav aria-label={t('lang.switchLabel')} className={cn('inline-flex items-center gap-2', className)} data-testid={testId}>
      {LOCALE_CODES.map((code, i) => (
        <span key={code} className="inline-flex items-center gap-2">
          {i > 0 && <span aria-hidden="true" className="text-soft">|</span>}
          {code === locale ? (
            <span aria-current="true" lang={htmlLangOf(code)} className="inline-flex items-center gap-1.5 font-medium">
              <LocaleFlag code={code} />
              {SITE_LOCALES[code].label}
            </span>
          ) : (
            <a
              href={hrefFor(code, pathname, search)}
              lang={htmlLangOf(code)}
              hrefLang={htmlLangOf(code)}
              data-lang-link={code}
              className="inline-flex min-h-[44px] items-center gap-1.5 hover:underline md:min-h-0 md:py-1"
            >
              <LocaleFlag code={code} />
              {SITE_LOCALES[code].label}
            </a>
          )}
        </span>
      ))}
    </nav>
  );
}

function WithSearch({ className, testId }: { className?: string; testId: string }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  return <Switch pathname={pathname} search={search} className={className} testId={testId} />;
}

/** "English | Türkçe": real links to the same path and query under the other locale. */
export function LanguageSwitch({ className, testId = 'language-switch' }: { className?: string; testId?: string }) {
  const locale = useLocale();
  return (
    <Suspense fallback={<Switch pathname={`/${locale}`} search="" className={className} testId={testId} />}>
      <WithSearch className={className} testId={testId} />
    </Suspense>
  );
}
