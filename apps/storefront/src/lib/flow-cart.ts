// Helpers for showing a bag grouped by shop.

export type BagShop = {
  key: string;
  name: string;
  handle?: string;
  items: any[];
};

export function groupByShop(cart: { items?: any[] | null } | null | undefined, fallbackName = 'Shop'): BagShop[] {
  const map = new Map<string, BagShop>();
  for (const item of cart?.items ?? []) {
    const seller = item.offer?.seller;
    const key = seller?.id ?? 'shop';
    if (!map.has(key)) map.set(key, { key, name: seller?.name ?? fallbackName, handle: seller?.handle, items: [] });
    map.get(key)!.items.push(item);
  }
  return [...map.values()];
}

/** Options shown on a line: variant options when present, otherwise the variant title (for example the size). */
export function lineOptions(item: any): Array<[string, string]> {
  const entries = Object.entries(item.variant_option_values ?? {}).map(([k, v]) => [k, String(v)] as [string, string]);
  if (entries.length) return entries;
  const t = item.variant_title || item.subtitle;
  if (t && t !== item.product_title && t !== 'Default' && t !== 'Default variant') return [['Option', String(t)]];
  return [];
}

export function lineOptionsText(item: any): string {
  return lineOptions(item)
    .map(([k, v]) => (k === 'Option' ? v : `${k}: ${v}`))
    .join(', ');
}
