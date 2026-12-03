'use client';

import { ReactNode, useEffect, useRef, useState } from 'react';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { useT } from '@/components/providers/Locale/LocaleProvider';
import { cn } from '@/lib/utils';

const FORM_ID = 'listing-filters';

/**
 * Client shell for a listing: the filter form (a left rail on desktop, a full-screen
 * "Filter and sort" sheet on mobile) and the sort select. The form is a plain GET form,
 * so the filters are links and fields that work without JavaScript; with JavaScript a
 * change updates the address bar and the results without a full page load.
 * The sections inside the form are server-rendered and passed in as `rail`.
 */
export function ListingShell({
  rail,
  sortValue,
  summary,
  chips,
  children,
  resultCount,
  hiddenFields
}: {
  rail: ReactNode;
  sortValue: string;
  summary: ReactNode;
  chips: ReactNode;
  children: ReactNode;
  resultCount: number;
  hiddenFields?: Record<string, string>;
}) {
  const { t, tn } = useT();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const [version, setVersion] = useState(0);
  const pushed = useRef<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const desktopSortRef = useRef<HTMLSelectElement>(null);

  // When the address changes by a link (a chip, "Clear all", the back button) rather than by this
  // form, rebuild the form's fields so they show the new state.
  const current = searchParams.toString();
  useEffect(() => {
    if (pushed.current !== null && pushed.current === current) return;
    setVersion((v) => v + 1);
  }, [current]);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        openerRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const closeSheet = () => {
    setOpen(false);
    openerRef.current?.focus();
  };

  const go = (closeAfter = false) => {
    const form = formRef.current;
    if (!form) return;
    const grouped = new Map<string, string[]>();
    for (const [key, value] of new FormData(form).entries()) {
      if (typeof value !== 'string' || value === '') continue;
      grouped.set(key, [...(grouped.get(key) ?? []), value]);
    }
    const next = new URLSearchParams();
    for (const [key, values] of grouped) {
      if (key === 'sortBy' && values[0] === 'created_at') continue;
      next.set(key, values.join(','));
    }
    const qs = next.toString();
    pushed.current = qs;
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    if (closeAfter) closeSheet();
  };

  return (
    <div className="lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10" data-testid="listing">
      <div
        className={cn(
          open ? 'fixed inset-0 z-[70] flex flex-col bg-paper' : 'hidden',
          'lg:static lg:z-auto lg:block lg:bg-transparent'
        )}
        role={open ? 'dialog' : undefined}
        aria-modal={open ? true : undefined}
        aria-label={open ? t('listing.filterSort') : undefined}
        data-testid="listing-filter-panel"
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4 lg:hidden">
          <p className="heading-sm">{t('listing.filterSort')}</p>
          <button
            ref={closeRef}
            type="button"
            onClick={closeSheet}
            className="min-h-[44px] px-2 text-[15px] underline underline-offset-4"
            data-testid="listing-filter-close"
          >
            {t('listing.close')}
          </button>
        </div>
        <form
          id={FORM_ID}
          ref={formRef}
          method="get"
          action={pathname}
          onSubmit={(event) => {
            event.preventDefault();
            go(true);
          }}
          onChange={(event) => {
            // Changes in the sheet wait for "Show results"; changes in the desktop rail apply at once.
            if (window.matchMedia('(min-width: 1024px)').matches && (event.target as HTMLElement).tagName !== 'SELECT') go();
          }}
          className="flex min-h-0 flex-1 flex-col"
        >
          {Object.entries(hiddenFields ?? {}).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <div className="min-h-0 flex-1 overflow-y-auto px-4 lg:overflow-visible lg:px-0" key={version}>
            <div className="border-b border-line py-4 lg:hidden">
              <label htmlFor="sort-mobile" className="heading-xs mb-2 block">
                {t('listing.sortBy')}
              </label>
              <SortSelect
                key={sortValue}
                id="sort-mobile"
                value={sortValue}
                onChange={(value) => {
                  if (desktopSortRef.current) desktopSortRef.current.value = value;
                }}
              />
            </div>
            {rail}
          </div>
          <div className="shrink-0 border-t border-line p-4 lg:hidden">
            <button type="submit" className="btn btn-primary w-full" data-testid="listing-filter-apply">
              {tn('listing.showResults', resultCount)}
            </button>
          </div>
          <noscript>
            <button type="submit" className="btn btn-primary mt-4">
              {t('listing.applyFilters')}
            </button>
          </noscript>
        </form>
      </div>

      <div className="min-w-0">
        <div className="flex items-center justify-between gap-4 border-b border-line pb-3">
          <div className="min-w-0 text-[14px] text-soft" aria-live="polite" data-testid="listing-summary">
            {summary}
          </div>
          <div className="flex items-center gap-3">
            <button
              ref={openerRef}
              type="button"
              onClick={() => setOpen(true)}
              className="btn btn-secondary px-4 lg:hidden"
              aria-haspopup="dialog"
              data-testid="listing-filter-open"
            >
              {t('listing.filterSort')}
            </button>
            <div className="hidden items-center gap-2 lg:flex">
              <label htmlFor="sort-desktop" className="text-[14px] text-soft">
                {t('listing.sortBy')}
              </label>
              <SortSelect key={sortValue} id="sort-desktop" selectRef={desktopSortRef} value={sortValue} onChange={() => go()} form={FORM_ID} />
            </div>
          </div>
        </div>
        {chips}
        {children}
      </div>
    </div>
  );
}

function SortSelect({
  id,
  value,
  onChange,
  form,
  selectRef
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  form?: string;
  selectRef?: React.Ref<HTMLSelectElement>;
}) {
  const { t } = useT();
  // Only the desktop select is named, so only it is submitted; the sheet's copy hands its value over.
  const isDesktop = id === 'sort-desktop';
  return (
    <select
      id={id}
      ref={selectRef}
      name={isDesktop ? 'sortBy' : undefined}
      form={isDesktop ? form : undefined}
      defaultValue={value}
      onChange={(event) => onChange(event.target.value)}
      className="h-11 w-full rounded-sm border border-line-strong bg-paper px-3 text-[14px] lg:w-auto"
      data-testid={isDesktop ? 'listing-sort' : 'listing-sort-mobile'}
    >
      <option value="created_at">{t('listing.sortNewest')}</option>
      <option value="price_asc">{t('listing.sortAsc')}</option>
      <option value="price_desc">{t('listing.sortDesc')}</option>
    </select>
  );
}
