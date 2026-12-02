import Link from 'next/link';

import { Picture } from '@/components/atoms/Picture/Picture';
import type { HomeContent } from '@/data/home';
import type { NavNode } from '@/lib/data/categories';

/** Square photo tiles, name under each: every department, then Shops. 6-up desktop, 3-up tablet, 2-up mobile. */
export function DepartmentTiles({
  heading,
  tree,
  shopsTile,
  locale
}: {
  heading: string;
  tree: NavNode[];
  shopsTile: HomeContent['departments']['shopsTile'];
  locale: string;
}) {
  const tiles = [
    ...tree.map((d) => ({
      key: d.id,
      label: d.name,
      href: `/${locale}/categories/${d.handle}`,
      src: d.image ?? d.banner ?? d.thumb ?? null,
      testId: 'department-tile'
    })),
    {
      key: 'shops',
      label: shopsTile.label,
      href: `/${locale}${shopsTile.href}`,
      src: shopsTile.photo.src,
      testId: 'shops-tile'
    }
  ];
  return (
    <section className="wrap section" aria-labelledby="home-departments">
      <h2 id="home-departments" className="heading-md mb-5 md:mb-6">
        {heading}
      </h2>
      <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 md:gap-6 lg:grid-cols-6 max-md:[&>li:last-child:nth-child(odd)]:col-span-2">
        {tiles.map((t) => (
          <li key={t.key}>
            <Link href={t.href} prefetch={false} className="group block" data-testid={t.testId}>
              <Picture
                src={t.src}
                alt=""
                ratio="1 / 1"
                sizes="(min-width: 1440px) 220px, (min-width: 1024px) 16vw, (min-width: 768px) 30vw, 46vw"
              />
              <span className="mt-2 block text-[15px] font-medium group-hover:underline">{t.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
