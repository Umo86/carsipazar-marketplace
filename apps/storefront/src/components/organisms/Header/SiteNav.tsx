'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { useT } from '@/components/providers/Locale/LocaleProvider';
import { CloseIcon } from '@/icons';

type Screen = 'root' | 'dept' | 'group';

const DESKTOP = '(min-width: 1024px)';
const DRAWER = '(max-width: 767.98px)';
const isDesktop = () => window.matchMedia(DESKTOP).matches;
/** Below 768px the list is a drill-down drawer; 768 to 1023px it is a plain sideways-scrolling bar. */
const isDrawer = () => window.matchMedia(DRAWER).matches;

/**
 * Behaviour for the server-rendered department list (MegaMenu).
 *  - Desktop (>= 1024px): mega-menu panels open on hover (120ms intent delay), click, or keyboard
 *    (Enter / Space / ArrowDown); Esc closes and returns focus to the department link.
 *  - 768 to 1023px: a single row that scrolls sideways; the links go straight to the department pages.
 *  - Below 768px: the same list is a left-hand drawer with drill-down
 *    departments -> groups -> categories, a back button, scroll lock, Esc and overlay close.
 * Before this component hydrates the panels still open with CSS (:hover / :focus-within).
 */
export function SiteNav({
  children,
  footer
}: {
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  const navRef = useRef<HTMLElement>(null);
  const [ready, setReady] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [screen, setScreen] = useState<Screen>('root');
  const { t } = useT();
  const menuLabel = t('nav.menu');
  const [title, setTitle] = useState(menuLabel);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingFocus = useRef<string | null>(null);
  const backRef = useRef<HTMLButtonElement>(null);

  const clearTimer = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  useEffect(() => setReady(true), []);

  const resetDrill = useCallback(() => {
    navRef.current?.querySelectorAll('[data-active]').forEach((el) => el.removeAttribute('data-active'));
    setScreen('root');
    setTitle(menuLabel);
  }, [menuLabel]);

  const closeDrawer = useCallback(
    (returnFocus = true) => {
      setDrawer(false);
      resetDrill();
      if (returnFocus) document.getElementById('menu-button')?.focus();
    },
    [resetDrill]
  );

  // Reflect the open department on the server-rendered markup.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    nav.querySelectorAll<HTMLElement>('li[data-dept]').forEach((li) => {
      const open = li.dataset.dept === openId;
      li.dataset.open = open ? 'true' : 'false';
      li.querySelector('[data-dept-link]')?.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    if (openId && pendingFocus.current === openId) {
      pendingFocus.current = null;
      nav.querySelector<HTMLElement>(`li[data-dept="${openId}"] .mega-panel a`)?.focus();
    }
  }, [openId]);

  // After drilling down, focus the Back button; after going back to the top, the close button.
  useEffect(() => {
    if (!drawer) return;
    if (screen !== 'root') backRef.current?.focus();
    else navRef.current?.querySelector<HTMLElement>('[data-drawer-close]')?.focus();
  }, [screen, drawer]);

  // Hamburger button.
  useEffect(() => {
    const toggle = () => {
      setDrawer((open) => {
        if (open) resetDrill();
        return !open;
      });
    };
    document.addEventListener('site-nav:toggle', toggle);
    return () => document.removeEventListener('site-nav:toggle', toggle);
  }, [resetDrill]);

  useEffect(() => {
    document.getElementById('menu-button')?.setAttribute('aria-expanded', drawer ? 'true' : 'false');
    if (!drawer) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const t = setTimeout(() => navRef.current?.querySelector<HTMLElement>('[data-drawer-close]')?.focus(), 30);
    return () => {
      clearTimeout(t);
      document.body.style.overflow = previous;
    };
  }, [drawer]);

  // Leaving the drawer layout while it is open.
  useEffect(() => {
    const mq = window.matchMedia(DRAWER);
    const onChange = () => {
      if (!mq.matches) closeDrawer(false);
      setOpenId(null);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [closeDrawer]);

  // Esc, and clicks outside the bar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (drawer) {
        e.preventDefault();
        closeDrawer();
      } else if (openId) {
        e.preventDefault();
        const link = navRef.current?.querySelector<HTMLElement>(`[data-dept-link="${openId}"]`);
        setOpenId(null);
        link?.focus();
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (openId && navRef.current && !navRef.current.contains(e.target as Node)) setOpenId(null);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [drawer, openId, closeDrawer]);

  const scheduleOpen = (id: string) => {
    clearTimer();
    if (openId === id) return;
    if (openId) setOpenId(id);
    else timer.current = setTimeout(() => setOpenId(id), 120);
  };
  const scheduleClose = () => {
    clearTimer();
    if (openId) timer.current = setTimeout(() => setOpenId(null), 160);
  };

  const onPointerOver = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || !isDesktop()) return;
    const li = (e.target as Element).closest<HTMLElement>('li[data-dept]');
    if (li?.dataset.dept && li.querySelector('.mega-panel')) scheduleOpen(li.dataset.dept);
    else scheduleClose();
  };

  const onClick = (e: React.MouseEvent) => {
    const link = (e.target as Element).closest<HTMLAnchorElement>('a');
    if (!link || !navRef.current?.contains(link)) return;
    const drill = link.dataset.drill;
    if (isDrawer()) {
      if (drill === 'dept') {
        e.preventDefault();
        const li = link.closest<HTMLElement>('li[data-dept]');
        li?.setAttribute('data-active', 'true');
        setTitle(li?.dataset.label || menuLabel);
        setScreen('dept');
        navRef.current?.querySelector('.site-nav-scroll')?.scrollTo({ top: 0 });
      } else if (drill === 'group') {
        e.preventDefault();
        const group = link.closest<HTMLElement>('.mega-group');
        group?.setAttribute('data-active', 'true');
        setTitle(group?.dataset.label || menuLabel);
        setScreen('group');
        navRef.current?.querySelector('.site-nav-scroll')?.scrollTo({ top: 0 });
      } else {
        closeDrawer(false);
      }
      return;
    }
    if (!isDesktop()) return;
    const id = link.dataset.deptLink;
    if (id && drill === 'dept' && openId !== id && e.detail > 0) {
      // First mouse or touch click opens the menu; a second click goes to the department page.
      e.preventDefault();
      clearTimer();
      setOpenId(id);
      return;
    }
    // Any other link in the bar or panel navigates: close the menu.
    clearTimer();
    setOpenId(null);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!isDesktop()) {
      if (isDrawer() && e.key === 'Tab' && drawer && navRef.current) {
        const focusable = Array.from(
          navRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')
        ).filter((el) => el.offsetParent !== null);
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
      return;
    }
    const link = (e.target as Element).closest<HTMLAnchorElement>('a[data-top]');
    if (!link) return;
    const id = link.dataset.deptLink;
    const hasMenu = Boolean(id && link.dataset.drill === 'dept');
    if (hasMenu && id && (e.key === 'ArrowDown' || e.key === ' ' || (e.key === 'Enter' && openId !== id))) {
      e.preventDefault();
      clearTimer();
      pendingFocus.current = id;
      if (openId === id) {
        navRef.current?.querySelector<HTMLElement>(`li[data-dept="${id}"] .mega-panel a`)?.focus();
        pendingFocus.current = null;
      } else {
        setOpenId(id);
      }
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const tops = Array.from(navRef.current?.querySelectorAll<HTMLElement>('a[data-top]') ?? []);
      const next = tops[tops.indexOf(link) + (e.key === 'ArrowRight' ? 1 : -1)];
      if (next) {
        e.preventDefault();
        setOpenId(null);
        next.focus();
      }
    }
  };

  const onBlur = (e: React.FocusEvent) => {
    if (!isDesktop() || !openId) return;
    const li = (e.target as Element).closest<HTMLElement>('li[data-dept]');
    if (li?.dataset.dept === openId && !li.contains(e.relatedTarget as Node | null)) setOpenId(null);
  };

  const back = () => {
    const nav = navRef.current;
    if (!nav) return;
    if (screen === 'group') {
      nav.querySelector('.mega-group[data-active]')?.removeAttribute('data-active');
      setScreen('dept');
      setTitle(nav.querySelector<HTMLElement>('li[data-active]')?.dataset.label || menuLabel);
    } else {
      resetDrill();
    }
  };

  return (
    <>
      {drawer && (
        <div
          className="fixed inset-0 z-[55] bg-ink/40 md:hidden"
          data-testid="drawer-overlay"
          onClick={() => closeDrawer()}
          aria-hidden="true"
        />
      )}
      <nav
        ref={navRef}
        id="site-nav"
        aria-label={drawer ? menuLabel : t('nav.departments')}
        role={drawer ? 'dialog' : undefined}
        aria-modal={drawer ? true : undefined}
        className="site-nav"
        data-ready={ready ? '' : undefined}
        data-open={drawer ? 'true' : 'false'}
        data-screen={screen}
        data-testid="site-nav"
        onPointerOver={onPointerOver}
        onPointerLeave={(e) => e.pointerType === 'mouse' && scheduleClose()}
        onClickCapture={onClick}
        onKeyDown={onKeyDown}
        onBlur={onBlur}
      >
        <div className="drawer-bar md:hidden">
          {screen !== 'root' ? (
            <button ref={backRef} type="button" className="drawer-back" onClick={back}>
              {t('nav.back')}
            </button>
          ) : (
            <span className="drawer-back" aria-hidden="true" />
          )}
          <span className="drawer-title" aria-live="polite">
            {title}
          </span>
          <button
            type="button"
            data-drawer-close=""
            className="flex h-11 w-11 items-center justify-center"
            aria-label={t('nav.close')}
            onClick={() => closeDrawer()}
          >
            <CloseIcon size={22} />
          </button>
        </div>
        <div className="site-nav-scroll">{children}</div>
        <div className="drawer-foot md:hidden">{footer}</div>
      </nav>
    </>
  );
}
