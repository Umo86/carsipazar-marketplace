import type { NavNode } from '@/lib/data/categories';
import type { TreeCategory } from '@/lib/data/category-tree';

import {
  CATEGORY_TR,
  COLOUR_TR,
  CONDITION_TR,
  COUNTRY_TR,
  DEPARTMENT_INTRO_TR,
  FACET_LABEL_TR,
  MATERIAL_TR,
  SIZE_GROUP_TR
} from './catalogue.tr';
import { intlLocaleOf, langOf } from './locale';

/**
 * Catalogue wording per locale. English is whatever the database holds, so every helper returns its
 * input unchanged for "gb". For "tr" they look the value up in catalogue.tr.ts and fall back to the input.
 * Shop names, product titles and descriptions are never passed through here.
 */
const isTr = (locale: string | null | undefined) => langOf(locale) === 'tr';

export const catName = (locale: string, handle: string, fallback: string) =>
  isTr(locale) ? CATEGORY_TR[handle] ?? fallback : fallback;

export const localizeNav = (tree: NavNode[], locale: string): NavNode[] =>
  isTr(locale)
    ? tree.map((n) => ({ ...n, name: catName(locale, n.handle, n.name), children: localizeNav(n.children, locale) }))
    : tree;

export const localizeTree = (tree: TreeCategory[], locale: string): TreeCategory[] =>
  isTr(locale) ? tree.map((c) => ({ ...c, name: catName(locale, c.handle, c.name) })) : tree;

export const departmentIntro = (locale: string, handle: string): string | null =>
  isTr(locale) ? DEPARTMENT_INTRO_TR[handle] ?? null : null;

export const facetLabel = (locale: string, name: string): string => {
  const en = name === 'Color' ? 'Colour' : name;
  return isTr(locale) ? FACET_LABEL_TR[name] ?? FACET_LABEL_TR[en] ?? en : en;
};

/** "6-12 months" -> "6-12 ay", "6-7 years" -> "6-7 yaş", "One size" -> "Tek beden". Codes such as "UK 5" and "XL" stay. */
const sizeValueTr = (v: string) => {
  const m = v.match(/^(\d+)-(\d+) (months?|years?)$/i);
  if (m) return `${m[1]}-${m[2]} ${/month/i.test(m[3]) ? 'ay' : 'yaş'}`;
  if (/^one size$/i.test(v)) return 'Tek beden';
  return v;
};

/** Facet value as shown to the shopper. The value in URLs and checkboxes stays the English one. */
export const facetValue = (locale: string, facetHandle: string, value: string): string => {
  if (!isTr(locale)) return value;
  if (facetHandle === 'color' || facetHandle === 'colour') return COLOUR_TR[value] ?? value;
  if (facetHandle === 'material') return MATERIAL_TR[value] ?? value;
  if (facetHandle === 'size') return sizeValueTr(value);
  if (facetHandle === 'condition') return CONDITION_TR[value] ?? value;
  return value;
};

export const sizeGroupTitle = (locale: string, title: string) => (isTr(locale) ? SIZE_GROUP_TR[title] ?? title : title);

export const countryName = (locale: string, iso2: string | null | undefined, fallback?: string | null) =>
  (isTr(locale) && iso2 && COUNTRY_TR[iso2.toLowerCase()]) || fallback || (iso2 ? iso2.toUpperCase() : '');

/** One bag line option, for example "Color: Black" / "Renk: Siyah". "Option" is the bare variant title (a size). */
export const lineOptionText = (locale: string, key: string, value: string): string => {
  if (!isTr(locale)) return key === 'Option' ? value : `${key}: ${value}`;
  const k = key.trim();
  const lk = k.toLowerCase();
  const handle = lk === 'color' || lk === 'colour' ? 'color' : lk;
  const v = key === 'Option' ? sizeValueTr(value) : facetValue(locale, handle, value);
  return key === 'Option' ? v : `${facetLabel(locale, k)}: ${v}`;
};

/* ------------------------------------------------------------------ search on /tr */

const trLower = (s: string) => s.toLocaleLowerCase('tr-TR');
/** Turkish plural endings are dropped so "elbiseler" and "elbise" meet. */
const stem = (w: string) => w.replace(/(ler|lar)$/u, '');
const words = (s: string) => trLower(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const singular = (w: string) => (w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.endsWith('es') && w.length > 4 ? w.slice(0, -2) : w.endsWith('s') ? w.slice(0, -1) : w);

type Index = Map<string, Set<string>>;
let index: Index | null = null;
let indexFor: unknown = null;

/** Turkish word stem -> English words it can stand for (category head nouns, colours, materials). */
const buildIndex = (englishNames: Record<string, string>): Index => {
  const map: Index = new Map();
  const add = (tr: string, en: string[]) => {
    for (const w of words(tr)) {
      const k = stem(w);
      if (k.length < 3) continue;
      const set = map.get(k) ?? new Set<string>();
      en.forEach((e) => set.add(e));
      map.set(k, set);
    }
  };
  for (const [handle, trName] of Object.entries(CATEGORY_TR)) {
    const en = englishNames[handle];
    if (!en) continue;
    const enWords = en.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    const head = enWords[enWords.length - 1];
    if (!head || head.length < 3) continue;
    add(trName, [head, singular(head)]);
  }
  for (const [en, tr] of [...Object.entries(COLOUR_TR), ...Object.entries(MATERIAL_TR)]) add(tr, [en.toLowerCase()]);
  return map;
};

/**
 * For /tr search: each query word becomes a group of alternatives (the word itself plus the English words
 * it can mean, found through the Turkish category, colour and material names). A product matches when every
 * group has at least one whole-word hit, so "elbise" finds dresses and "siyah" finds black items.
 * `englishNames` is handle -> English category name (from the live tree).
 */
export const expandQuery = (locale: string, query: string, englishNames: Record<string, string>): string[][] | null => {
  if (!isTr(locale)) return null;
  if (!index || indexFor !== Object.keys(englishNames).length) {
    index = buildIndex(englishNames);
    indexFor = Object.keys(englishNames).length;
  }
  const out: string[][] = [];
  for (const w of words(query)) {
    const alts = new Set<string>([w]);
    for (const a of index.get(stem(w)) ?? []) alts.add(a);
    out.push([...alts]);
  }
  return out;
};

export const intlLocale = intlLocaleOf;
