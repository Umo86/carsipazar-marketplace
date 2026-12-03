'use client';

import { useT } from '@/components/providers/Locale/LocaleProvider';

/** First focusable element on the page: jumps past the header to the main landmark. Visible only when focused. */
export function SkipLink() {
  const { t } = useT();
  return (
    <a
      href="#main-content"
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:border focus:border-ink focus:bg-paper focus:px-4 focus:py-3 focus:text-[15px] focus:text-ink"
      onClick={(event) => {
        // Pages without the id (account, bag) still land on their main element.
        const target = document.getElementById('main-content') ?? document.querySelector('main');
        if (!target) return;
        event.preventDefault();
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        (target as HTMLElement).focus();
        target.scrollIntoView();
      }}
    >
      {t('nav.skip')}
    </a>
  );
}
