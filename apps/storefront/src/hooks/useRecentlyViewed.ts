'use client';

import { useCallback, useSyncExternalStore } from 'react';

const KEY = 'carsipazar.recentlyViewed';
const EVENT = 'carsipazar:recently-viewed';
const MAX = 12;

/** What identifies a product plus its title and picture, saved in the shopper's own browser (localStorage). No prices. */
export type RecentProduct = {
  id: string;
  handle: string;
  title: string;
  /** Translated titles, kept so the list reads in the page language (Turkish title for /tr, English title for /gb). */
  metadata?: { title_tr?: string; title_en?: string } | null;
  thumbnail?: string | null;
};

const EMPTY: RecentProduct[] = [];
let cachedRaw: string | null = null;
let cachedValue: RecentProduct[] = EMPTY;

function read(): RecentProduct[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return EMPTY;
  }
  if (raw === cachedRaw) return cachedValue;
  cachedRaw = raw;
  try {
    const parsed = raw ? JSON.parse(raw) : [];
    cachedValue =
      Array.isArray(parsed) && parsed.length
        ? (parsed as RecentProduct[]).map((p) => ({ id: p.id, handle: p.handle, title: p.title, metadata: p.metadata?.title_tr || p.metadata?.title_en ? { ...(p.metadata.title_tr ? { title_tr: p.metadata.title_tr } : {}), ...(p.metadata.title_en ? { title_en: p.metadata.title_en } : {}) } : null, thumbnail: p.thumbnail }))
        : EMPTY;
  } catch {
    cachedValue = EMPTY;
  }
  return cachedValue;
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/** Recently viewed products, newest first. Empty on the server and until the browser has read storage. */
export function useRecentlyViewed() {
  const items = useSyncExternalStore(subscribe, read, () => EMPTY);

  const add = useCallback((product: RecentProduct) => {
    if (!product?.handle) return;
    const next = [product, ...read().filter((p) => p.handle !== product.handle)].slice(0, MAX);
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      return;
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return { items, add };
}
