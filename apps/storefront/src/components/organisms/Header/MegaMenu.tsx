import Link from 'next/link';

import { Picture } from '@/components/atoms/Picture/Picture';
import type { NavNode } from '@/lib/data/categories';
import { getMessages } from '@/lib/i18n/server';

const catHref = (locale: string, handle: string) => `/${locale}/categories/${handle}`;

/**
 * The department list: one <li> per department, each holding its mega-menu panel,
 * followed by "Shops" and "Sale". Rendered on the server, so every link is in the HTML
 * before any JavaScript runs. Desktop shows it as the department bar with drop-down panels;
 * below 1024px the same markup is the drill-down drawer (see SiteNav and globals.css).
 */
export function MegaMenu({ tree, locale }: { tree: NavNode[]; locale: string }) {
  const { t, lower } = getMessages(locale);
  return (
    <ul className="dept-list">
      {tree.map((dept) => {
        const groups = dept.children;
        const tile = dept.banner || dept.image;
        const panelId = `mega-${dept.handle}`;
        return (
          <li key={dept.id} className="dept-item" data-dept={dept.handle} data-label={dept.name}>
            <Link
              href={catHref(locale, dept.handle)}
              prefetch={false}
              className="dept-link"
              data-top=""
              data-dept-link={dept.handle}
              data-drill={groups.length ? 'dept' : undefined}
              aria-haspopup={groups.length ? 'true' : undefined}
              aria-expanded={groups.length ? 'false' : undefined}
              aria-controls={groups.length ? panelId : undefined}
            >
              {dept.name}
            </Link>
            {groups.length > 0 && (
              <div id={panelId} className="mega-panel" role="region" aria-label={t('menu.deptCategories', { name: dept.name })}>
                <div className="mega-inner wrap">
                  <div className="mega-body">
                    <Link href={catHref(locale, dept.handle)} prefetch={false} className="mega-all">
                      {t('menu.allDept', { name: dept.name })}
                    </Link>
                    <div className="mega-cols" style={{ ['--cols' as string]: groups.length }}>
                      {groups.map((group) => (
                        <div key={group.id} className="mega-col">
                          <div className="mega-group" data-label={group.name}>
                            <Link
                              href={catHref(locale, group.handle)}
                              prefetch={false}
                              className="mega-group-link"
                              data-drill={group.children.length ? 'group' : undefined}
                            >
                              {group.name}
                            </Link>
                            {group.children.length > 0 && (
                              <ul className="mega-cats">
                                <li className="mega-group-all">
                                  <Link href={catHref(locale, group.handle)} prefetch={false}>
                                    {t('menu.seeAll', { name: lower(group.name) })}
                                  </Link>
                                </li>
                                {group.children.map((cat) => (
                                  <li key={cat.id}>
                                    <Link href={catHref(locale, cat.handle)} prefetch={false}>
                                      {cat.name}
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <Link href={catHref(locale, dept.handle)} prefetch={false} className="mega-tile">
                    <Picture
                      src={tile}
                      alt=""
                      ratio="4 / 5"
                      sizes="260px"
                    />
                    <span className="mega-tile-title">{t('menu.shopDept', { name: dept.name })}</span>
                  </Link>
                </div>
              </div>
            )}
          </li>
        );
      })}
      <li className="dept-plain">
        <Link href={`/${locale}/sellers`} prefetch={false} className="dept-link" data-top="">
          {t('nav.shops')}
        </Link>
      </li>
      <li className="dept-plain">
        <Link href={`/${locale}/sale`} prefetch={false} className="dept-link dept-link-sale" data-top="">
          {t('nav.sale')}
        </Link>
      </li>
    </ul>
  );
}
