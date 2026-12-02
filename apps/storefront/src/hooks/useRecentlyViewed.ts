'use client';

import { useCallback, useSyncExternalStore } from 'react';

const KEY = 'carsipazar.recentlyViewed';
const EVENT = 'carsipazar:recently-viewed';
const MAX = 12;

/** The few fields a product card needs, saved in the shopper's own browser (localStorage). */
export type RecentProduct = {
  id: string;
  handle: string;
  title: string;
  thumbnail?: string | null;
  variants?: { id: string; calculated_price?: unknown }[];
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
    cachedValue = Array.isArray(parsed) && parsed.length ? (parsed as RecentProduct[]) : EMPTY;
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
