import { ReactNode } from 'react';

import Link from 'next/link';

import { ProductGrid } from '@/components/organisms/ProductGrid/ProductGrid';
import { LISTING_PAGE_SIZE, countListing, getListing, parseListingParams, type Facet, type ListingParams, type ListingScope } from '@/lib/data/listing';
import { colourHex, isMultiColour } from '@/lib/helpers/colours';
import { formatMoney } from '@/lib/helpers/get-card-price';
import { cn } from '@/lib/utils';

import { ListingShell } from './ListingShell';
import { listingHref } from './listing-url';

export type BranchLink = { label: string; path: string; current?: boolean; indent?: number };
export type Crumb = { label: string; path?: string };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export const Breadcrumb = ({ locale, items }: { locale: string; items: Crumb[] }) => (
  <nav aria-label="Breadcrumb" className="mb-4 text-[13px] text-soft" data-testid="breadcrumbs">
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {items.map((item, index) => (
        <li key={`${item.label}-${index}`} className="flex items-center gap-2">
          {index > 0 ? <span aria-hidden="true">/</span> : null}
          {item.path !== undefined && index < items.length - 1 ? (
            <Link href={`/${locale}${item.path}`} className="hover:text-ink hover:underline underline-offset-4">
              {item.label}
            </Link>
          ) : (
            <span aria-current={index === items.length - 1 ? 'page' : undefined} className={index === items.length - 1 ? 'text-ink' : undefined}>
              {item.label}
            </span>
          )}
        </li>
      ))}
    </ol>
  </nav>
);

/** Horizontal strip of child links, scrolls sideways when it is too long. */
export const ChildStrip = ({ locale, links, label }: { locale: string; links: { label: string; path: string }[]; label: string }) =>
  links.length ? (
    <nav aria-label={label} className="-mx-4 mb-6 md:-mx-6 lg:mx-0" data-testid="child-strip">
      <ul className="scrollbar-hide flex gap-2 overflow-x-auto px-4 py-1 md:px-6 lg:px-0">
        {links.map((link) => (
          <li key={link.path} className="shrink-0">
            <Link
              href={`/${locale}${link.path}`}
              className="inline-flex min-h-[40px] items-center border border-line-strong px-4 text-[14px] hover:border-ink"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  ) : null;

const Section = ({ title, open = false, children, testId }: { title: string; open?: boolean; children: ReactNode; testId?: string }) => (
  <details open={open} className="group border-b border-line py-4" data-testid={testId}>
    <summary className="flex min-h-[28px] cursor-pointer list-none items-center justify-between heading-xs [&::-webkit-details-marker]:hidden">
      {title}
      <span aria-hidden="true" className="text-[18px] leading-none group-open:hidden">+</span>
      <span aria-hidden="true" className="hidden text-[18px] leading-none group-open:inline">&minus;</span>
    </summary>
    <div className="mt-3">{children}</div>
  </details>
);

const FacetSection = ({ facet, open }: { facet: Facet; open: boolean }) => {
  const isColour = facet.handle === 'color' || facet.handle === 'colour';
  const isSize = facet.handle === 'size';
  return (
    <Section title={facet.name === 'Color' ? 'Colour' : facet.name} open={open} testId={`filter-${facet.handle}`}>
      {isSize ? (
        <div className="flex flex-wrap gap-2">
          {facet.values.map((v) => (
            <label key={v.value} className="relative">
              <input type="checkbox" name={facet.handle} value={v.value} defaultChecked={v.selected} className="peer sr-only" />
              <span className="flex h-11 min-w-[44px] cursor-pointer items-center justify-center border border-line-strong px-3 text-[14px] peer-checked:border-ink peer-checked:bg-ink peer-checked:text-paper peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus">
                {v.value}
              </span>
            </label>
          ))}
        </div>
      ) : (
        <ul className={cn('flex flex-col', facet.values.length > 8 && 'max-h-[320px] overflow-y-auto pr-1')}>
          {facet.values.map((v) => {
            const hex = isColour ? colourHex(v.value) : null;
            return (
              <li key={v.value}>
                <label className="flex min-h-[40px] cursor-pointer items-center gap-3 text-[14px]">
                  <input type="checkbox" name={facet.handle} value={v.value} defaultChecked={v.selected} className="peer sr-only" />
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex h-5 w-5 shrink-0 items-center justify-center border border-line-strong peer-checked:border-ink peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus',
                      isColour ? 'rounded-full' : 'peer-checked:bg-ink'
                    )}
                    style={isColour && hex ? { backgroundColor: hex } : undefined}
                  >
                    {isColour && isMultiColour(v.value) ? <span className="multi-gradient h-full w-full rounded-full" /> : null}
                  </span>
                  <span className="flex-1">{v.value}</span>
                  <span className="text-[13px] text-soft">{v.count}</span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
};

const Pagination = ({
  locale,
  path,
  params,
  query,
  pages,
  page
}: {
  locale: string;
  path: string;
  params: ListingParams;
  query?: string;
  pages: number;
  page: number;
}) => {
  if (pages <= 1) return null;
  const shown = new Set<number>([1, pages, page, page - 1, page + 1]);
  const list = [...shown].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const href = (n: number) => listingHref(locale, path, params, query, (next) => (next.page = n));
  const items: (number | 'gap')[] = [];
  list.forEach((n, i) => {
    if (i > 0 && n - list[i - 1] > 1) items.push('gap');
    items.push(n);
  });
  const cell = 'inline-flex h-11 min-w-[44px] items-center justify-center px-3 text-[14px]';
  return (
    <nav aria-label="Pagination" className="mt-12 flex flex-wrap items-center justify-center gap-1" data-testid="pagination">
      {page > 1 ? (
        <Link href={href(page - 1)} rel="prev" className={cn(cell, 'border border-line-strong hover:border-ink')} data-testid="pagination-prev">
          Previous
        </Link>
      ) : null}
      {items.map((item, i) =>
        item === 'gap' ? (
          <span key={`gap-${i}`} className={cell} aria-hidden="true">
            &hellip;
          </span>
        ) : (
          <Link
            key={item}
            href={href(item)}
            aria-current={item === page ? 'page' : undefined}
            aria-label={`Page ${item}`}
            className={cn(cell, item === page ? 'bg-ink text-paper' : 'border border-line-strong hover:border-ink')}
            data-testid={`pagination-page-${item}`}
          >
            {item}
          </Link>
        )
      )}
      {page < pages ? (
        <Link href={href(page + 1)} rel="next" className={cn(cell, 'border border-line-strong hover:border-ink')} data-testid="pagination-next">
          Next
        </Link>
      ) : null}
    </nav>
  );
};

/**
 * The product listing used by every grid page: filters, sort, active chips, grid, pagination.
 * The page around it supplies the breadcrumb, title and child strip.
 */
export async function Listing({
  scope,
  searchParams,
  locale,
  path,
  branch,
  branchTitle = 'Category',
  emptyHint
}: {
  scope: ListingScope;
  searchParams: SearchParams;
  locale: string;
  /** Path of this page without the region, e.g. "/categories/women-dresses". */
  path: string;
  branch?: BranchLink[];
  branchTitle?: string;
  emptyHint?: ReactNode;
}) {
  const raw = await searchParams;
  const params = parseListingParams(raw);
  const result = await getListing(scope, params);
  const { products, count, page, pages, facets, priceBounds, shops } = result;
  const query = scope.query;
  const href = (change?: (next: ListingParams) => void) => listingHref(locale, path, params, query, change);

  const activeChips: { label: string; remove: string }[] = [];
  for (const facet of facets) {
    for (const v of facet.values.filter((x) => x.selected)) {
      activeChips.push({
        label: `${facet.name === 'Color' ? 'Colour' : facet.name}: ${v.value}`,
        remove: href((n) => {
          n.filters[facet.handle] = (n.filters[facet.handle] ?? []).filter((x) => x.toLowerCase() !== v.value.toLowerCase());
          n.page = 1;
        })
      });
    }
  }
  if (params.minPrice !== null || params.maxPrice !== null) {
    const label =
      params.minPrice !== null && params.maxPrice !== null
        ? `${formatMoney(params.minPrice)} to ${formatMoney(params.maxPrice)}`
        : params.minPrice !== null
          ? `From ${formatMoney(params.minPrice)}`
          : `Up to ${formatMoney(params.maxPrice)}`;
    activeChips.push({
      label: `Price: ${label}`,
      remove: href((n) => {
        n.minPrice = null;
        n.maxPrice = null;
        n.page = 1;
      })
    });
  }
  const clearAll = listingHref(locale, path, { filters: {}, minPrice: null, maxPrice: null, sort: params.sort, page: 1 }, query);

  const from = count ? (page - 1) * LISTING_PAGE_SIZE + 1 : 0;
  const to = Math.min(page * LISTING_PAGE_SIZE, count);

  const rail = (
    <>
      {branch?.length ? (
        <Section title={branchTitle} open testId="filter-category">
          <ul className="flex flex-col">
            {branch.map((link) => (
              <li key={link.path} style={{ paddingLeft: (link.indent ?? 0) * 12 }}>
                <Link
                  href={`/${locale}${link.path}`}
                  aria-current={link.current ? 'page' : undefined}
                  className={cn('flex min-h-[36px] items-center text-[14px] hover:underline underline-offset-4', link.current && 'font-semibold')}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
      <Section title="Price" open testId="filter-price">
        <div className="flex items-end gap-3">
          <div className="flex-1">
            <label htmlFor="min_price" className="mb-1 block text-[13px] text-soft">
              From (&pound;)
            </label>
            <input
              id="min_price"
              name="min_price"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              defaultValue={params.minPrice ?? ''}
              placeholder={priceBounds ? String(priceBounds.min) : undefined}
              className="h-11 w-full rounded-sm border border-line-strong px-3 text-[14px]"
            />
          </div>
          <div className="flex-1">
            <label htmlFor="max_price" className="mb-1 block text-[13px] text-soft">
              To (&pound;)
            </label>
            <input
              id="max_price"
              name="max_price"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              defaultValue={params.maxPrice ?? ''}
              placeholder={priceBounds ? String(priceBounds.max) : undefined}
              className="h-11 w-full rounded-sm border border-line-strong px-3 text-[14px]"
            />
          </div>
        </div>
      </Section>
      {facets.map((facet, index) => (
        <FacetSection key={facet.handle} facet={facet} open={index < 2} />
      ))}
    </>
  );

  const chips = activeChips.length ? (
    <div className="flex flex-wrap items-center gap-2 py-3" data-testid="active-filters">
      {activeChips.map((chip) => (
        <Link
          key={chip.label}
          href={chip.remove}
          aria-label={`Remove filter ${chip.label}`}
          className="inline-flex min-h-[36px] items-center gap-2 border border-ink px-3 text-[13px] hover:bg-mist"
          data-testid="active-filter-chip"
        >
          {chip.label}
          <span aria-hidden="true">&times;</span>
        </Link>
      ))}
      <Link href={clearAll} className="ml-1 inline-flex min-h-[36px] items-center text-[13px] underline underline-offset-4" data-testid="clear-all-filters">
        Clear all
      </Link>
    </div>
  ) : null;

  return (
    <ListingShell
      rail={rail}
      sortValue={params.sort}
      resultCount={count}
      hiddenFields={query ? { query } : undefined}
      summary={count ? <span data-testid="listing-range">{`Showing ${from} to ${to} of ${count}`}</span> : <span>No products</span>}
      chips={chips}
    >
      <p className="sr-only" data-testid="listing-count-value">{count}</p>
      {products.length ? (
        <div className="mt-6">
          <ProductGrid products={products} shops={shops} />
          <Pagination locale={locale} path={path} params={params} query={query} pages={pages} page={page} />
        </div>
      ) : (
        <div className="py-16 text-center" data-testid="listing-empty">
          <p className="heading-md">{activeChips.length ? 'Nothing matches those filters' : 'There is nothing here yet'}</p>
          <p className="mx-auto mt-2 max-w-md text-soft">
            {activeChips.length
              ? 'Try removing a filter, or clear them all to see everything in this section.'
              : (emptyHint ?? 'Try another department, or search for something else.')}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {activeChips.length ? (
              <Link href={clearAll} className="btn btn-primary">
                Clear all filters
              </Link>
            ) : null}
            <Link href={`/${locale}`} className="btn btn-secondary">
              Back to the home page
            </Link>
          </div>
        </div>
      )}
    </ListingShell>
  );
}

export const ListingFallback = () => (
  <div aria-busy="true" className="lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10" data-testid="listing-fallback">
    <div className="hidden lg:block" />
    <div>
      <div className="mb-6 h-6 w-48 animate-pulse bg-mist" />
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <li key={i}>
            <div className="aspect-[3/4] animate-pulse bg-mist" />
            <div className="mt-3 h-3 w-1/3 animate-pulse bg-mist" />
            <div className="mt-2 h-4 w-4/5 animate-pulse bg-mist" />
          </li>
        ))}
      </ul>
    </div>
  </div>
);

/** The page's h1 with the number of results. The title shows at once; the count follows. */
export async function CountedTitle({
  scope,
  searchParams,
  title,
  className = 'heading-lg'
}: {
  scope: ListingScope;
  searchParams: SearchParams;
  title: string;
  className?: string;
}) {
  const count = await countListing(scope, parseListingParams(await searchParams));
  return (
    <h1 className={cn(className, 'flex flex-wrap items-baseline gap-x-3')} data-testid="listing-title">
      <span data-testid="listing-title-text">{title}</span>
      <span className="text-[15px] font-normal text-soft" data-testid="listing-count">
        {count} {count === 1 ? 'product' : 'products'}
      </span>
    </h1>
  );
}

export const PlainTitle = ({ title, className = 'heading-lg' }: { title: string; className?: string }) => (
  <h1 className={className} data-testid="listing-title">
    <span data-testid="listing-title-text">{title}</span>
  </h1>
);
