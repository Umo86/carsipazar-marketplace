import type { NavNode } from '@/lib/data/categories';
import type { TreeCategory } from '@/lib/data/category-tree';

import {
  CATEGORY_TR,
  COLOUR_TR,
  CONDITION_TR,
  COUNTRY_TR,
  DELIVERY_DESC_TR,
  DELIVERY_NAME_TR,
  DEPARTMENT_INTRO_TR,
  DEPARTMENT_PREFIX_TR,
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

/**
 * Turkish-insensitive folding: lower case with Turkish rules, then ı/i, ş/s, ç/c, ğ/g, ö/o, ü/u meet,
 * so "ayakkabi" (typed on a UK keyboard) finds what "ayakkabı" finds. Used on BOTH sides of a /tr search.
 */
export const foldTr = (s: string): string =>
  s
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u');

/** Turkish plural endings are dropped so "elbiseler" and "elbise" meet. */
const stem = (w: string) => w.replace(/(ler|lar)$/u, '');
const words = (s: string) => foldTr(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const singular = (w: string) =>
  w.endsWith('ies') ? `${w.slice(0, -3)}y` : /(ss|x|ch|sh)es$/.test(w) ? w.slice(0, -2) : w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w;
/** English segment words that never stand for a product. */
const EN_SKIP = new Set(['and', 'the', 'for', 'with', 'by', 'shop', 'all', 'new', 'other', 'under', 'over', 'to', 'of', 'in', 'pounds']);
/** Singular forms that are also everyday adjectives or other words in product titles ("Light blue jeans", "flat sandals"). */
const AMBIGUOUS_SINGULAR = new Set(['light', 'flat', 'top', 'set', 'short', 'glass', 'case', 'pant']);

type Index = Map<string, Set<string>>;
let index: Index | null = null;
/** Whole Turkish category parts of two or more words ("spor ayakkabi") -> English head nouns. */
let phrases: Index | null = null;
let indexFor: unknown = null;

/**
 * Turkish word stem (folded) -> English words it can stand for. Category names are split into their
 * parts ("Kazak ve triko" / "Jumpers and knitwear"); when both names have the same number of parts they are
 * paired in order, otherwise every Turkish part may mean every English part. Inside a part, the Turkish head
 * word (the last one, "Masa lambası" -> "lambası") stands for the English head noun ("Table lamps" -> "lamps").
 * Colours and materials map one to one.
 */
const buildIndex = (englishNames: Record<string, string>): Index => {
  const map: Index = new Map();
  phrases = new Map();
  const add = (trWord: string, en: string[]) => {
    const k = stem(trWord);
    if (k.length < 3) return;
    const set = map.get(k) ?? new Set<string>();
    for (const e of en) {
      set.add(e);
      const one = singular(e);
      if (!AMBIGUOUS_SINGULAR.has(one)) set.add(one);
    }
    map.set(k, set);
  };
  const addPhrase = (trWords: string[], en: string[]) => {
    if (trWords.length < 2) return;
    const k = trWords.map(stem).join(' ');
    const set = phrases!.get(k) ?? new Set<string>();
    for (const e of en) {
      set.add(e);
      const one = singular(e);
      if (!AMBIGUOUS_SINGULAR.has(one)) set.add(one);
    }
    phrases!.set(k, set);
  };
  const parts = (s: string, sep: RegExp) => s.split(sep).map((x) => x.trim()).filter(Boolean);
  for (const [handle, trName] of Object.entries(CATEGORY_TR)) {
    const en = englishNames[handle];
    if (!en) continue;
    const trParts = parts(trName, /,| ve /i).map(words).filter((w) => w.length);
    const enParts = parts(en.toLowerCase(), /,| and | & /).map((p) => p.split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !EN_SKIP.has(w))).filter((w) => w.length);
    if (!trParts.length || !enParts.length) continue;
    const pairs: [string[], string[]][] =
      trParts.length === enParts.length ? trParts.map((t, i) => [t, enParts[i]]) : trParts.map((t) => [t, enParts.map((e) => e[e.length - 1])]);
    for (const [t, e] of pairs) {
      const enHead = e[e.length - 1];
      add(t[t.length - 1], [enHead]);
      addPhrase(t, [enHead]);
    }
  }
  for (const [en, tr] of [...Object.entries(COLOUR_TR), ...Object.entries(MATERIAL_TR)]) for (const w of words(tr)) add(w, [en.toLowerCase()]);
  return map;
};

/** Index entries for a folded query word: the same stem, or a stem that differs only by a short suffix ("ayakkabi" / "ayakkabisi"). */
const lookup = (idx: Index, w: string): string[] => {
  const k = stem(w);
  const out = new Set<string>(idx.get(k) ?? []);
  if (k.length >= 4)
    for (const [key, set] of idx) {
      if (key === k) continue;
      const near = (key.startsWith(k) && key.length - k.length <= 3) || (k.startsWith(key) && key.length >= 4 && k.length - key.length <= 3);
      if (near) set.forEach((x) => out.add(x));
    }
  return [...out];
};

/**
 * For /tr search: each query word becomes a group of alternatives (the folded word itself plus the English words
 * it can mean, found through the Turkish category, colour and material names). A product matches when every
 * group has at least one whole-word hit in the folded product text, so "elbise" finds dresses, "siyah" finds
 * black items and "ayakkabi" finds what "ayakkabı" finds. /gb search does not use this.
 * `englishNames` is handle -> English category name (from the live tree).
 */
export const expandQuery = (locale: string, query: string, englishNames: Record<string, string>): string[][] | null => {
  if (!isTr(locale)) return null;
  if (!index || indexFor !== Object.keys(englishNames).length) {
    index = buildIndex(englishNames);
    indexFor = Object.keys(englishNames).length;
  }
  const ws = words(query);
  // A query that is a whole Turkish category name ("spor ayakkabı") means that category's head noun.
  const phrase = ws.length > 1 ? phrases?.get(ws.map(stem).join(' ')) : undefined;
  if (phrase) return [[ws.join(' '), ...phrase]];
  const out: string[][] = [];
  for (const w of ws) {
    const alts = new Set<string>([w]);
    for (const a of lookup(index, w)) alts.add(a);
    out.push([...alts]);
  }
  return out;
};

/** A delivery option's name or description as stored by the shop, in Turkish on /tr when known. */
export const deliveryName = (locale: string, name: string | null | undefined): string =>
  name ? (isTr(locale) ? DELIVERY_NAME_TR[name.trim().toLowerCase()] ?? name : name) : '';

export const deliveryDescription = (locale: string, text: string | null | undefined): string =>
  text ? (isTr(locale) ? DELIVERY_DESC_TR[text.trim().toLowerCase()] ?? text : text) : '';

/**
 * /tr page title for a category, from its trail (department first, the category last; names already Turkish).
 * "Kadın elbise", "Erkek çocuk bot", "Kanepe", "Doğum günü"; "3-6 ay (Bebek)" where a prefix would not read;
 * a name used twice in one department gets its group: "Ceket (Erkek spor giyim)".
 */
export const categoryTitleTr = (trail: { handle: string; name: string }[], clashInDepartment: boolean): string => {
  const dept = trail[0];
  const cat = trail[trail.length - 1];
  if (trail.length === 1) return dept.name;
  const lc = (x: string) => x.toLocaleLowerCase('tr-TR');
  const group = trail.length > 2 ? trail[1].name : null;
  const notANoun = /^\d/.test(cat.name) || /^(yaşa göre|yeni gelenler)$/i.test(lc(cat.name)) || /bebek/.test(lc(cat.name));
  if (DEPARTMENT_PREFIX_TR.has(dept.handle) && !lc(cat.name).includes(lc(dept.name))) {
    if (notANoun) return cat.name.includes('(') ? cat.name : `${cat.name} (${dept.name})`;
    const base = `${dept.name} ${lc(cat.name)}`;
    return clashInDepartment && group ? `${base} (${lc(group)})` : base;
  }
  return clashInDepartment && group ? `${cat.name} (${group})` : cat.name;
};

export const intlLocale = intlLocaleOf;
