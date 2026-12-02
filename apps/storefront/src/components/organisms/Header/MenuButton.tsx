'use client';

import { HamburgerMenuIcon } from '@/icons';

/** Hamburger (below 1024px). SiteNav listens for the event and keeps aria-expanded in step. */
export function MenuButton() {
  return (
    <button
      type="button"
      id="menu-button"
      className="-ml-2 flex h-11 w-11 items-center justify-center lg:hidden"
      aria-label="Open menu"
      aria-controls="site-nav"
      aria-expanded="false"
      onClick={() => document.dispatchEvent(new CustomEvent('site-nav:toggle'))}
    >
      <HamburgerMenuIcon size={22} />
    </button>
  );
}
