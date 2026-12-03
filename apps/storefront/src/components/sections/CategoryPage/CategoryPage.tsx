import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Picture } from '@/components/atoms/Picture/Picture';
import { ProductRail } from '@/components/organisms/ProductGrid/ProductRail';
import { Breadcrumb, ChildStrip, CountedTitle, Listing, ListingFallback, PlainTitle, type BranchLink } from '@/components/sections/Listing/Listing';
import {
  childrenOf,
  departments,
  findCategory,
  getCategoryTree,
  isDepartment,
  metaString,
  pathTo,
  subtreeIds,
  type TreeCategory
} from '@/lib/data/category-tree';
import { HIDE_EMPTY, getCategoryStats, type CategoryStats } from '@/lib/data/category-counts';
import { getNewest } from '@/lib/data/listing';
import { getBaseUrl } from '@/lib/helpers/base-url';
import { departmentIntro as departmentIntroTr, localizeTree } from '@/lib/i18n/catalogue';
import { countryOf } from '@/lib/i18n/locale';
import { getMessages } from '@/lib/i18n/server';
import { Suspense } from 'react';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const catPath = (c: TreeCategory) => `/categories/${c.handle}`;

const POSSESSIVE: Record<string, string> = { women: "Women's", men: "Men's", boys: "Boys'", girls: "Girls'", baby: 'Baby' };
const upFirst = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** One plain sentence for a department banner, built from its group names (a description in the database wins). */
const departmentIntro = (dept: TreeCategory, groups: TreeCategory[], locale: string) => {
  const translated = departmentIntroTr(locale, dept.handle);
  if (translated) return translated;
  if (dept.description) return dept.description;
  const names = groups
    .filter((g) => !/^shop by|^gifts by/i.test(g.name))
    .slice(0, 3)
    .map((g) => g.name.toLowerCase().replace(/ and /g, ' & '));
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0] || dept.name.toLowerCase();
  const poss = POSSESSIVE[dept.name.toLowerCase()];
  return `${poss ? `${poss} ${list}` : upFirst(list)} from independent shops, in one bag.`;
};

/** Where to go from a category with nothing in it. */
const EmptyCategory = ({
  tree,
  category,
  stats,
  locale
}: {
  tree: TreeCategory[];
  category: TreeCategory;
  stats: CategoryStats;
  locale: string;
}) => {
  const { t, lower } = getMessages(locale);
  const trail = pathTo(tree, category);
  const parent = trail.length > 1 ? trail[trail.length - 2] : null;
  const dept = trail[0];
  const siblings = parent
    ? childrenOf(tree, parent.id)
        .filter((c) => c.id !== category.id && (stats.counts[c.id] ?? 0) > 0)
        .slice(0, 8)
    : [];
  const links: { label: string; href: string; primary?: boolean }[] = [];
  if (parent) links.push({ label: t('cat.seeAll', { name: parent.name }), href: catPath(parent), primary: true });
  if (dept && parent && dept.id !== parent.id) links.push({ label: dept.name, href: catPath(dept) });
  for (const sib of siblings) links.push({ label: sib.name, href: catPath(sib) });
  links.push({ label: t('listing.browseSale'), href: '/sale' });
  return (
    <div className="mx-auto mt-2 max-w-xl" data-testid="empty-links">
      <p className="text-soft">{t('cat.empty', { name: lower(category.name) })}</p>
      <ul className="mt-6 flex flex-wrap justify-center gap-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={`/${locale}${l.href}`}
              className={`btn ${l.primary ? 'btn-primary' : 'btn-secondary'}`}
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
};

const jsonLd = (id: string, data: unknown) => (
  <script id={id} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
);

/** Category links shown in the filter rail: ancestors, the category itself, then what is below it (or its siblings). */
const buildBranch = (tree: TreeCategory[], category: TreeCategory, stats: CategoryStats, locale: string): BranchLink[] => {
  const { t } = getMessages(locale);
  const visible = (c: TreeCategory) => !HIDE_EMPTY || (stats.counts[c.id] ?? 0) > 0;
  const trail = pathTo(tree, category);
  const links: BranchLink[] = trail.map((c, i) => ({
    label: c.id === category.id && i === 0 ? t('cat.all', { name: c.name }) : c.name,
    path: catPath(c),
    current: c.id === category.id,
    indent: i
  }));
  const kids = childrenOf(tree, category.id);
  if (kids.length) {
    for (const k of kids.filter(visible)) links.push({ label: k.name, path: catPath(k), indent: trail.length });
  } else if (category.parent_category_id) {
    // Leaf: replace its own row with its siblings so the shopper can move sideways.
    const parent = tree.find((c) => c.id === category.parent_category_id);
    if (parent) {
      links.pop();
      for (const s of childrenOf(tree, parent.id).filter((x) => x.id === category.id || visible(x))) {
        links.push({ label: s.name, path: catPath(s), current: s.id === category.id, indent: trail.length - 1 });
      }
    }
  }
  return links;
};

export async function CategoryPageContent({
  handle,
  locale,
  searchParams
}: {
  handle: string;
  locale: string;
  searchParams: SearchParams;
}) {
  const { t } = getMessages(locale);
  const country = countryOf(locale);
  const [rawTree, stats] = await Promise.all([getCategoryTree(), getCategoryStats()]);
  const tree = localizeTree(rawTree, locale);
  const category = findCategory(tree, handle);
  if (!category) notFound();
  const total = stats.counts[category.id] ?? 0;
  const visible = (c: TreeCategory) => !HIDE_EMPTY || (stats.counts[c.id] ?? 0) > 0;

  const ids = subtreeIds(tree, category);
  const trail = pathTo(tree, category);
  const baseUrl = getBaseUrl();
  const crumbs = [
    { label: t('crumb.home'), path: '' },
    ...trail.map((c, i) => ({ label: c.name, path: i < trail.length - 1 ? catPath(c) : undefined }))
  ];
  const breadcrumbLd = jsonLd('ld-breadcrumbs-category', {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: `${baseUrl}/${locale}${catPath(c)}`
    }))
  });

  if (isDepartment(tree, category)) {
    const groups = childrenOf(tree, category.id);
    const tileGroups = groups.filter((g) => (stats.counts[g.id] ?? 0) > 0);
    const banner = metaString(category, 'banner');
    // A "New in" row only makes sense when the grid below holds more than the row would show.
    const newest = total >= 13 ? await getNewest({ countryCode: country, categoryIds: ids }, 12) : null;
    return (
      <>
        {breadcrumbLd}
        <div data-testid="department-page">
          <div data-testid="department-banner">
            {banner ? (
              <>
                <Picture src={banner} alt="" ratio="4 / 3" sizes="100vw" priority className="md:hidden" />
                <Picture src={banner} alt="" ratio="16 / 5" sizes="100vw" priority className="hidden md:block" position="50% 35%" />
              </>
            ) : null}
            <div className="wrap py-8 md:py-10">
              <Breadcrumb locale={locale} items={crumbs} />
              <Suspense fallback={<PlainTitle title={category.name} className="display-sm" />}>
                <CountedTitle locale={locale} scope={{ countryCode: country, locale, categoryIds: ids }} searchParams={searchParams} title={category.name} className="display-sm" />
              </Suspense>
              <p className="mt-2 max-w-xl text-[17px] leading-[24px] text-soft">
                {departmentIntro(category, groups, locale)}
              </p>
            </div>
          </div>

          <div className="wrap">
            {tileGroups.length ? (
              <section aria-label={t('cat.shopByType', { name: category.name })} className="pb-8" data-testid="department-tiles">
                <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6 lg:grid-cols-[repeat(auto-fit,minmax(180px,1fr))] max-md:[&>li:last-child:nth-child(odd)]:col-span-2">
                  {tileGroups.map((group) => {
                    // A group with no picture of its own shows the newest product in it.
                    const image = metaString(group, 'image') ?? stats.thumbs[group.id] ?? null;
                    return (
                      <li key={group.id}>
                        <Link href={`/${locale}${catPath(group)}`} className="group block" data-testid="department-tile">
                          <Picture src={image} alt="" ratio="4 / 5" sizes="(min-width: 1024px) 18vw, (min-width: 768px) 30vw, 46vw" />
                          <span className="mt-3 block text-[15px] font-medium group-hover:underline underline-offset-4">{group.name}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}

            {newest ? <ProductRail title={t('cat.newIn', { name: category.name })} products={newest.products} shops={newest.shops} /> : null}

            <section aria-labelledby="all-products" className="pt-8 pb-16">
              <h2 id="all-products" className="heading-md mb-5">
                {t('cat.all', { name: category.name })}
              </h2>
              <Suspense fallback={<ListingFallback />}>
                <Listing
                  scope={{ countryCode: country, locale, categoryIds: ids }}
                  searchParams={searchParams}
                  locale={locale}
                  path={catPath(category)}
                  branch={buildBranch(tree, category, stats, locale)}
                  railDesktopOnly
                  emptyContent={<EmptyCategory tree={tree} category={category} stats={stats} locale={locale} />}
                />
              </Suspense>
            </section>
          </div>
        </div>
      </>
    );
  }

  const kids = childrenOf(tree, category.id).filter(visible);
  return (
    <div className="wrap py-6 md:py-8" data-testid="category-page">
      {breadcrumbLd}
      <Breadcrumb locale={locale} items={crumbs} />
      <div className="mb-6">
        <Suspense fallback={<PlainTitle title={category.name} />}>
          <CountedTitle locale={locale} scope={{ countryCode: country, locale, categoryIds: ids }} searchParams={searchParams} title={category.name} />
        </Suspense>
      </div>
      <ChildStrip locale={locale} label={t('cat.categories', { name: category.name })} links={kids.map((k) => ({ label: k.name, path: catPath(k) }))} />
      <Suspense fallback={<ListingFallback />}>
        <Listing
          scope={{ countryCode: country, locale, categoryIds: ids }}
          searchParams={searchParams}
          locale={locale}
          path={catPath(category)}
          branch={buildBranch(tree, category, stats, locale)}
          railDesktopOnly
          emptyContent={<EmptyCategory tree={tree} category={category} stats={stats} locale={locale} />}
        />
      </Suspense>
    </div>
  );
}

/** All departments, as links, for the "all products" and search pages. */
export const departmentLinks = async (locale: string): Promise<BranchLink[]> => {
  const tree = localizeTree(await getCategoryTree(), locale);
  return departments(tree).map((d) => ({ label: d.name, path: catPath(d) }));
};
