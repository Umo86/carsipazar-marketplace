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
import { getNewest } from '@/lib/data/listing';
import { getBaseUrl } from '@/lib/helpers/base-url';
import { Suspense } from 'react';

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const catPath = (c: TreeCategory) => `/categories/${c.handle}`;

const jsonLd = (id: string, data: unknown) => (
  <script id={id} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />
);

/** Category links shown in the filter rail: ancestors, the category itself, then what is below it (or its siblings). */
const buildBranch = (tree: TreeCategory[], category: TreeCategory): BranchLink[] => {
  const trail = pathTo(tree, category);
  const links: BranchLink[] = trail.map((c, i) => ({
    label: c.id === category.id && i === 0 ? `All ${c.name}` : c.name,
    path: catPath(c),
    current: c.id === category.id,
    indent: i
  }));
  const kids = childrenOf(tree, category.id);
  if (kids.length) {
    for (const k of kids) links.push({ label: k.name, path: catPath(k), indent: trail.length });
  } else if (category.parent_category_id) {
    // Leaf: replace its own row with its siblings so the shopper can move sideways.
    const parent = tree.find((c) => c.id === category.parent_category_id);
    if (parent) {
      links.pop();
      for (const s of childrenOf(tree, parent.id)) {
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
  const tree = await getCategoryTree();
  const category = findCategory(tree, handle);
  if (!category) notFound();

  const ids = subtreeIds(tree, category);
  const trail = pathTo(tree, category);
  const baseUrl = getBaseUrl();
  const crumbs = [
    { label: 'Home', path: '' },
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
    const banner = metaString(category, 'banner');
    const newest = await getNewest({ countryCode: locale, categoryIds: ids }, 12);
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
                <CountedTitle scope={{ countryCode: locale, categoryIds: ids }} searchParams={searchParams} title={category.name} className="display-sm" />
              </Suspense>
              <p className="mt-2 max-w-xl text-[17px] leading-[24px] text-soft">
                {category.description || `Everything in ${category.name.toLowerCase()} from independent shops, in one basket.`}
              </p>
            </div>
          </div>

          <div className="wrap">
            {groups.length ? (
              <section aria-label={`Shop ${category.name} by type`} className="pb-8" data-testid="department-tiles">
                <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6 lg:grid-cols-[repeat(auto-fit,minmax(180px,1fr))]">
                  {groups.map((group) => {
                    const image = metaString(group, 'image');
                    return (
                      <li key={group.id}>
                        <Link href={`/${locale}${catPath(group)}`} className="group block" data-testid="department-tile">
                          {image ? (
                            <Picture src={image} alt="" ratio="4 / 5" sizes="(min-width: 1024px) 18vw, (min-width: 768px) 30vw, 46vw" />
                          ) : (
                            <div className="flex aspect-[4/5] w-full items-end bg-mist p-4" aria-hidden="true" />
                          )}
                          <span className="mt-3 block text-[15px] font-medium group-hover:underline underline-offset-4">{group.name}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}

            <ProductRail title={`New in ${category.name}`} products={newest.products} shops={newest.shops} />

            <section aria-labelledby="all-products" className="pt-8 pb-16">
              <h2 id="all-products" className="heading-md mb-5">
                All {category.name}
              </h2>
              <Suspense fallback={<ListingFallback />}>
                <Listing
                  scope={{ countryCode: locale, categoryIds: ids }}
                  searchParams={searchParams}
                  locale={locale}
                  path={catPath(category)}
                  branch={buildBranch(tree, category)}
                />
              </Suspense>
            </section>
          </div>
        </div>
      </>
    );
  }

  const kids = childrenOf(tree, category.id);
  return (
    <div className="wrap py-6 md:py-8" data-testid="category-page">
      {breadcrumbLd}
      <Breadcrumb locale={locale} items={crumbs} />
      <div className="mb-6">
        <Suspense fallback={<PlainTitle title={category.name} />}>
          <CountedTitle scope={{ countryCode: locale, categoryIds: ids }} searchParams={searchParams} title={category.name} />
        </Suspense>
      </div>
      <ChildStrip locale={locale} label={`${category.name} categories`} links={kids.map((k) => ({ label: k.name, path: catPath(k) }))} />
      <Suspense fallback={<ListingFallback />}>
        <Listing
          scope={{ countryCode: locale, categoryIds: ids }}
          searchParams={searchParams}
          locale={locale}
          path={catPath(category)}
          branch={buildBranch(tree, category)}
        />
      </Suspense>
    </div>
  );
}

/** All departments, as links, for the "all products" and search pages. */
export const departmentLinks = async (): Promise<BranchLink[]> => {
  const tree = await getCategoryTree();
  return departments(tree).map((d) => ({ label: d.name, path: catPath(d) }));
};
