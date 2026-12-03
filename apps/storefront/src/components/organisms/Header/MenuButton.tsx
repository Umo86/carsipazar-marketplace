'use client';

import { useT } from '@/components/providers/Locale/LocaleProvider';
import { HamburgerMenuIcon } from '@/icons';

/** Hamburger (below 1024px). SiteNav listens for the event and keeps aria-expanded in step. */
export function MenuButton() {
  const { t } = useT();
  return (
    <button
      type="button"
      id="menu-button"
      className="-ml-2 flex h-11 w-11 items-center justify-center md:hidden"
      aria-label={t('nav.open')}
      aria-controls="site-nav"
      aria-expanded="false"
      onClick={() => document.dispatchEvent(new CustomEvent('site-nav:toggle'))}
    >
      <HamburgerMenuIcon size={22} />
    </button>
  );
}
