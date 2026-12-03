import 'server-only';

import { cookies as nextCookies } from 'next/headers';

import { DEFAULT_LOCALE, langOf } from '@/lib/i18n/locale';
import { getMessages } from '@/lib/i18n/server';

import { sdk } from '../client';
import { getAuthHeaders } from './cookies';

export type OrderLine = { title: string; option?: string; qty: number; total: number; thumb?: string | null; handle?: string | null };
export type OrderShop = {
  name: string;
  handle?: string | null;
  orderNo?: number | null;
  status?: string | null;
  lines: OrderLine[];
  delivery?: number;
  deliveryName?: string | null;
  total?: number;
};
export type OrderView = {
  id: string;
  groupNo?: number | null;
  createdAt?: string | null;
  email?: string | null;
  address?: { name: string; lines: string; phone?: string | null } | null;
  shops: OrderShop[];
  items: number;
  delivery: number;
  total: number;
  currency: string;
  fromAccount: boolean;
};

/** product handle -> title in the page language (title_tr on /tr, title_en on /gb), for the lines of an order (the order only keeps the shop's own title as a snapshot). */
async function translatedTitles(group: any, lang: 'tr' | 'en'): Promise<Record<string, string>> {
  const ids = [...new Set<string>((group?.orders ?? []).flatMap((o: any) => (o.items ?? []).map((i: any) => i.product_handle)).filter(Boolean))];
  if (!ids.length) return {};
  try {
    const { products } = (await sdk.store.products.query({ handle: ids, fields: 'id,handle,+metadata', limit: ids.length, fetchOptions: { cache: 'no-store' } } as never)) as unknown as {
      products: { handle: string; metadata?: Record<string, unknown> | null }[];
    };
    return Object.fromEntries(products.flatMap((p) => (typeof p.metadata?.[`title_${lang}`] === 'string' && p.metadata[`title_${lang}`] ? [[p.handle, p.metadata[`title_${lang}`] as string]] : [])));
  } catch {
    return {};
  }
}

function fromGroup(g: any, shopFallback: string, trTitles: Record<string, string> = {}): OrderView {
  const shops: OrderShop[] = (g.orders ?? []).map((o: any) => ({
    name: o.seller?.name ?? shopFallback,
    handle: o.seller?.handle,
    orderNo: o.display_id,
    status: o.status,
    lines: (o.items ?? []).map((i: any) => ({
      title: trTitles[i.product_handle] ?? i.product_title ?? i.title,
      option: i.variant_title && i.variant_title !== i.product_title ? i.variant_title : undefined,
      qty: i.quantity,
      total: i.total ?? i.unit_price * i.quantity,
      thumb: i.thumbnail,
      handle: i.product_handle
    })),
    delivery: o.shipping_total ?? 0,
    total: o.total
  }));
  const items = (g.orders ?? []).reduce((n: number, o: any) => n + (o.item_total ?? 0), 0);
  const delivery = shops.reduce((n, s) => n + (s.delivery ?? 0), 0);
  return {
    id: g.id,
    groupNo: g.display_id,
    createdAt: g.created_at,
    shops,
    items,
    delivery,
    total: g.total ?? items + delivery,
    currency: g.orders?.[0]?.currency_code ?? 'gbp',
    fromAccount: true
  };
}

/** Finds an order group for the signed-in customer, or the guest's own just-placed order. Returns null when unknown. */
export async function getOrderView(id: string, locale: string = DEFAULT_LOCALE): Promise<OrderView | null> {
  const shopFallback = getMessages(locale).t('common.shop');
  if (!/^og_[A-Za-z0-9]+$/.test(id)) return null;
  const headers = { ...(await getAuthHeaders()) };
  if ('authorization' in headers) {
    const group = await (
      sdk.store.orderGroups.$id.query({ $id: id, fetchOptions: { headers, cache: 'no-cache' } } as never) as unknown as Promise<{ order_group: any }>
    )
      .then(r => r.order_group)
      .catch(() => null);
    if (group) return fromGroup(group, shopFallback, await translatedTitles(group, langOf(locale) === 'tr' ? 'tr' : 'en'));
  }
  try {
    const jar = await nextCookies();
    const raw = jar.get('_cp_last_order')?.value;
    if (!raw) return null;
    const snap = JSON.parse(raw);
    if (snap.id !== id) return null;
    const shops: OrderShop[] = (snap.shops ?? []).map((s: any) => ({
      name: s.name,
      handle: s.handle,
      orderNo: s.orderNo,
      lines: (s.items ?? []).map((i: any) => ({ title: i.t, option: i.o || undefined, qty: i.q, total: i.p })),
      delivery: s.delivery?.amount ?? 0,
      deliveryName: s.delivery?.name
    }));
    return {
      id,
      email: snap.email,
      address: snap.address,
      shops,
      items: snap.totals?.items ?? 0,
      delivery: snap.totals?.delivery ?? 0,
      total: snap.totals?.total ?? 0,
      currency: snap.totals?.currency ?? 'gbp',
      fromAccount: false
    };
  } catch {
    return null;
  }
}
