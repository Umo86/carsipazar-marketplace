'use server';

import { HttpTypes } from '@medusajs/types';
import { revalidatePath, revalidateTag } from 'next/cache';
import { redirect } from 'next/navigation';

import { PREVIEW_MODE, normalisePostcode, refusalText, validPhone } from '@/lib/flow';
import { DEFAULT_LOCALE, cartLangOf, isSiteLocale } from '@/lib/i18n/locale';
import { getMessages } from '@/lib/i18n/server';
import medusaError from '@/lib/helpers/medusa-error';
import { parseVariantIdsFromError } from '@/lib/helpers/parse-variant-error';

import { sdk } from '../client';
import {
  getAuthHeaders,
  getCacheOptions,
  getCacheTag,
  getCartId,
  removeCartId,
  setCartId
} from './cookies';
import { cookies as nextCookies } from 'next/headers';

import { checkoutPassHeaders, hasCheckoutPass } from './checkout-pass';
import { retrieveCustomer, syncCustomerLang } from './customer';
import { listCartShippingMethods } from './fulfillment';
import { getRegion } from './regions';
import { localLineTitle } from '@/lib/i18n/local-text';

export async function retrieveCart(cartId?: string) {
  const id = cartId || (await getCartId());

  if (!id) {
    return null;
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  return await sdk.store.carts.$id
    .query({
      $id: id,
      fields:
        '*items,*region, *items.product, *items.variant, *items.variant.options,' +
        '*items.thumbnail, *items.metadata, +items.total, *promotions, +shipping_methods.name, *items.offer, *items.offer.seller' +
        '',
      fetchOptions: { headers, cache: 'no-cache' }
    })
    .then(async ({ cart }) => {
      // Mercur only reports stock on the offers route: attach it to each line as `stock`.
      try {
        const ids = Array.from(new Set((cart?.items ?? []).map((i: any) => i.metadata?.offer_id).filter(Boolean)));
        if (ids.length) {
          const r = (await sdk.store.offers.query({
            id: ids,
            fields: 'id,+inventory_quantity',
            limit: ids.length,
            fetchOptions: { headers, cache: 'no-cache' }
          } as never)) as unknown as { offers: Array<{ id: string; inventory_quantity?: number | null }> };
          const stock = new Map((r.offers ?? []).map(o => [o.id, o.inventory_quantity]));
          for (const item of (cart?.items ?? []) as any[]) {
            const q = stock.get(item.metadata?.offer_id);
            if (typeof q === 'number') item.stock = q;
          }
        }
      } catch {}
      return cart;
    })
    .catch(error => {
      console.error('Failed to retrieve cart', error);
      return null;
    });
}

/**
 * `countryCode` is the site locale ("gb" English, "tr" Turkish). Both are the UK region, so a bag started
 * on one is the same bag on the other; only `metadata.lang` (used for emails) follows the language.
 */
export async function getOrSetCart(countryCode: string) {
  const region = await getRegion(countryCode);
  const lang = cartLangOf(countryCode);

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`);
  }

  let cart = await retrieveCart();

  const headers = {
    ...(await getAuthHeaders())
  };

  if (!cart) {
    const cartResp = await sdk.store.carts.mutate({
      region_id: region.id,
      metadata: { lang },
      fetchOptions: { headers }
    });
    cart = cartResp.cart;

    await setCartId(cart.id);
  }

  if (cart && (cart?.region_id !== region.id || (cart.metadata as { lang?: string } | null)?.lang !== lang)) {
    await sdk.store.carts.$id.mutate({
      $id: cart.id,
      region_id: region.id,
      metadata: { ...(cart.metadata ?? {}), lang },
      fetchOptions: { headers }
    });
  }

  return cart;
}

export async function updateCart(data: HttpTypes.StoreUpdateCart) {
  const cartId = await getCartId();

  if (!cartId) {
    throw new Error('No existing cart found, please create one before updating');
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  return await sdk.store.carts.$id
    .mutate({ $id: cartId, ...data, fetchOptions: { headers } })
    .then(async ({ cart }) => {
      const cartCacheTag = await getCacheTag('carts');
      await revalidateTag(cartCacheTag, { expire: 0 });
      return cart;
    })
    .catch(medusaError);
}

// Line-item actions return the refreshed cart instead of revalidating: carts are
// never in the data cache, and a revalidate inside a Server Action re-renders the
// whole current route on every quantity change.
export async function addToCart({
  offerId,
  quantity,
  countryCode
}: {
  offerId: string;
  quantity: number;
  countryCode: string;
}) {
  if (!offerId) {
    throw new Error('Missing offer ID when adding to cart');
  }

  const cart = await getOrSetCart(countryCode);

  if (!cart) {
    throw new Error('Error retrieving or creating cart');
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  // Line items are offer-scoped: the same variant sold by two sellers are two
  // distinct offers and two distinct lines. Dedup by the offer stamped on
  // `metadata.offer_id` (requested by `retrieveCart`).
  const currentItem = cart.items?.find(
    item => item.metadata?.offer_id === offerId
  );

  if (currentItem) {
    await sdk.store.carts.$id.lineItems.$lineId
      .mutate({
        $id: cart.id,
        $lineId: currentItem.id,
        quantity: currentItem.quantity + quantity,
        fetchOptions: { headers }
      })
      .catch(medusaError);
  } else {
    await (sdk.store.carts.$id.lineItems
      .mutate({
        $id: cart.id,
        offer_id: offerId,
        quantity,
        fetchOptions: { headers }
      } as never) as unknown as Promise<{ cart: HttpTypes.StoreCart }>)
      .catch(medusaError);
  }

  return retrieveCart(cart.id);
}

export async function updateLineItem({ lineId, quantity }: { lineId: string; quantity: number }) {
  if (!lineId) {
    throw new Error('Missing lineItem ID when updating line item');
  }

  const cartId = await getCartId();

  if (!cartId) {
    throw new Error('Missing cart ID when updating line item');
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  await sdk.store.carts.$id.lineItems.$lineId
    .mutate({
      $id: cartId,
      $lineId: lineId,
      quantity,
      fetchOptions: { headers }
    })
    .catch(medusaError);

  return retrieveCart(cartId);
}

export async function deleteLineItem(lineId: string) {
  if (!lineId) {
    throw new Error('Missing lineItem ID when deleting line item');
  }

  const cartId = await getCartId();

  if (!cartId) {
    throw new Error('Missing cart ID when deleting line item');
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  await sdk.store.carts.$id.lineItems.$lineId
    .delete({ $id: cartId, $lineId: lineId, fetchOptions: { headers } })
    .catch(medusaError);

  return retrieveCart(cartId);
}

export async function setShippingMethod({
  cartId,
  shippingMethodId
}: {
  cartId: string;
  shippingMethodId: string;
}) {
  const headers = {
    ...(await getAuthHeaders())
  };

  const res = await sdk.store.carts.$id.shippingMethods
    .mutate({ $id: cartId, option_id: shippingMethodId, fetchOptions: { headers } })
    .then(data => ({ ok: true, error: null, data }))
    .catch(error => ({ ok: false, error, data: null }));

  const cartCacheTag = await getCacheTag('carts');
  revalidateTag(cartCacheTag, { expire: 0 });

  return res;
}

export async function initiatePaymentSession(
  cart: HttpTypes.StoreCart,
  data: {
    provider_id: string;
    context?: Record<string, unknown>;
  },
  countryCode?: string
): Promise<{ ok: true } | { ok: false; status?: number; message: string }> {
  const locale = isSiteLocale((countryCode || '').toLowerCase()) ? countryCode!.toLowerCase() : DEFAULT_LOCALE;
  const { t, lang } = getMessages(locale);
  const headers = {
    ...(await getAuthHeaders())
  };
  // Starting a payment is refused with 403 while checkout is switched off, unless this browser holds the pass.
  const sessionHeaders = { ...headers, ...(await checkoutPassHeaders()) };

  try {
    let paymentCollection = cart.payment_collection;

    if (!paymentCollection) {
      const { payment_collection } = await sdk.store.paymentCollections.mutate({
        cart_id: cart.id,
        fetchOptions: { headers }
      });
      paymentCollection = payment_collection;
    }

    await sdk.store.paymentCollections.$id.paymentSessions.mutate({
      $id: paymentCollection.id,
      provider_id: data.provider_id,
      ...(data.context ? { context: data.context } : {}),
      fetchOptions: { headers: sessionHeaders }
    });

    const cartCacheTag = await getCacheTag('carts');
    revalidateTag(cartCacheTag, { expire: 0 });

    return { ok: true };
  } catch (error: any) {
    const status = typeof error?.status === 'number' ? error.status : undefined;
    return {
      ok: false,
      status,
      message: refusalText({ status, message: error?.message }, `${t('preview.notice')} ${t('preview.checkoutExtra')}`, t('checkout.paymentFailed'), lang === 'tr')
    };
  }
}

export async function applyPromotions(codes: string[]) {
  const cartId = await getCartId();

  if (!cartId) {
    return { success: false, error: "No existing cart found" }
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  try {
    const { cart } = await sdk.store.carts.$id.mutate({
      $id: cartId,
      promo_codes: codes,
      fetchOptions: { headers }
    })
    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag, { expire: 0 })
    // @ts-ignore
    const applied = cart.promotions?.some((promotion: any) =>
      codes.includes(promotion.code)
    )
    return { success: true, applied }
  } catch (error: any) {
    const errorMessage =
      error?.response?.data?.message ||
      error?.message ||
      "Failed to apply promotion code"
    return { success: false, error: errorMessage }
  }
}

export async function removeShippingMethod(shippingMethodId: string) {
  const cartId = await getCartId();

  if (!cartId) {
    throw new Error('No existing cart found');
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  return ((sdk.store.carts.$id.shippingMethods as unknown as { delete: (i: never) => unknown })
    .delete({
      $id: cartId,
      shipping_method_ids: [shippingMethodId],
      fetchOptions: { headers }
    } as never) as unknown as Promise<{ cart: HttpTypes.StoreCart }>)
    .then(async () => {
      const cartCacheTag = await getCacheTag('carts');
      revalidateTag(cartCacheTag, { expire: 0 });
    })
    .catch(medusaError);
}

export async function deletePromotionCode(promoId: string) {
  const cartId = await getCartId();

  if (!cartId) {
    throw new Error('No existing cart found');
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  return ((sdk.store.carts.$id.promotions as unknown as { delete: (i: never) => unknown })
    .delete({
      $id: cartId,
      promo_codes: [promoId],
      fetchOptions: { headers }
    } as never) as unknown as Promise<{ cart: HttpTypes.StoreCart }>)
    .then(async () => {
      const cartCacheTag = await getCacheTag('carts');
      revalidateTag(cartCacheTag, { expire: 0 });
    })
    .catch(medusaError);
}

export type AddressResult = { ok: boolean; errors?: Record<string, string>; message?: string };

/** Saves the delivery address (also used as the billing address). Validates again on the server. */
export async function saveCheckoutAddress(formData: FormData): Promise<AddressResult> {
  const rawLocale = String(formData.get('locale') ?? '').toLowerCase();
  const locale = isSiteLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const { t } = getMessages(locale);
  const cartId = await getCartId();
  if (!cartId) return { ok: false, message: t('checkout.bagNotFoundAdd') };

  const get = (k: string) => String(formData.get(k) ?? '').trim();
  const errors: Record<string, string> = {};

  const first_name = get('shipping_address.first_name');
  const last_name = get('shipping_address.last_name');
  const address_1 = get('shipping_address.address_1');
  const city = get('shipping_address.city');
  const company = get('shipping_address.company');
  const province = get('shipping_address.province');
  const phone = get('shipping_address.phone');
  const country_code = (get('shipping_address.country_code') || 'gb').toLowerCase();

  if (!first_name) errors['shipping_address.first_name'] = t('checkout.err.firstName');
  if (!last_name) errors['shipping_address.last_name'] = t('checkout.err.lastName');
  if (!address_1) errors['shipping_address.address_1'] = t('checkout.err.address');
  if (!city) errors['shipping_address.city'] = t('checkout.err.city');

  const postal_code = normalisePostcode(get('shipping_address.postal_code'));
  if (!postal_code) errors['shipping_address.postal_code'] = t('checkout.err.postcode');

  if (!phone) errors['shipping_address.phone'] = t('checkout.err.phone');
  else if (!validPhone(phone)) errors['shipping_address.phone'] = t('checkout.err.phoneFormat');

  // A signed-in customer always orders under their account email.
  const customer = await retrieveCustomer();
  let email = customer?.email || get('email');
  if (!customer) {
    if (!email) errors['email'] = t('checkout.err.email');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors['email'] = t('checkout.err.emailFormat');
  }

  if (Object.keys(errors).length) return { ok: false, errors };

  const address = { first_name, last_name, address_1, address_2: '', company, postal_code, city, country_code, province, phone };

  try {
    await updateCart({ shipping_address: address, billing_address: address, email, metadata: { lang: cartLangOf(locale) } } as any);
    await revalidatePath('/cart');
    return { ok: true };
  } catch (e: any) {
    return { ok: false, message: String(e?.message || t('checkout.addrSaveFailed')) };
  }
}

type OrderSnapshot = {
  id: string;
  email?: string | null;
  address?: { name: string; lines: string; phone?: string | null };
  shops: Array<{
    name: string;
    handle?: string;
    orderNo?: number;
    items: Array<{ t: string; o: string; q: number; p: number }>;
    delivery?: { name: string; amount: number };
  }>;
  totals: { items: number; delivery: number; total: number; currency: string };
};

function snapshotOf(cart: any, group: any, optionSeller: Map<string, string>, locale: string): OrderSnapshot {
  const { t } = getMessages(locale);
  const bySeller = new Map<string, OrderSnapshot['shops'][number]>();
  for (const it of cart.items ?? []) {
    const seller = it.offer?.seller;
    const key = seller?.id ?? 'x';
    if (!bySeller.has(key)) bySeller.set(key, { name: seller?.name ?? t('common.shop'), handle: seller?.handle, items: [] });
    bySeller.get(key)!.items.push({
      t: localLineTitle(it, locale).slice(0, 70),
      o: Object.values(it.variant_option_values ?? {}).join(', ').slice(0, 40),
      q: it.quantity,
      p: it.subtotal ?? 0
    });
  }
  const shops = [...bySeller.values()];
  for (const m of cart.shipping_methods ?? []) {
    const sellerName = optionSeller.get(m.shipping_option_id);
    const shop = shops.find(x => x.name === sellerName) ?? (shops.length === 1 ? shops[0] : undefined);
    if (shop) shop.delivery = { name: String(m.name ?? t('summary.delivery')), amount: m.amount ?? 0 };
  }
  for (const o of group?.orders ?? []) {
    const shop = shops.find(s => s.name === o.seller?.name);
    if (shop) shop.orderNo = o.display_id;
  }
  const a = cart.shipping_address;
  return {
    id: group.id,
    email: cart.email,
    address: a
      ? { name: `${a.first_name ?? ''} ${a.last_name ?? ''}`.trim(), lines: [a.address_1, a.city, a.postal_code].filter(Boolean).join(', '), phone: a.phone }
      : undefined,
    shops,
    totals: {
      items: cart.item_subtotal ?? 0,
      delivery: cart.shipping_subtotal ?? 0,
      total: cart.total ?? 0,
      currency: cart.currency_code ?? 'gbp'
    }
  };
}

export async function placeOrder(countryCode?: string) {
  const locale = isSiteLocale((countryCode || '').toLowerCase()) ? countryCode!.toLowerCase() : DEFAULT_LOCALE;
  const { t, lang } = getMessages(locale);
  const previewText = `${t('preview.notice')} ${t('preview.checkoutExtra')}`;
  // Preview mode: only a browser holding the owner's checkout pass may place an order. The same rule the page uses.
  const passHeaders = await checkoutPassHeaders();
  if (PREVIEW_MODE && !(await hasCheckoutPass())) {
    return { ok: false, error: { message: previewText, status: 403 }, data: null as any };
  }

  const id = await getCartId();

  if (!id) {
    return { ok: false, error: { message: t('checkout.bagNotFound') }, data: null as any };
  }

  const headers = {
    ...(await getAuthHeaders())
  };

  const before = await retrieveCart(id).catch(() => null);
  // The order email follows the language the shopper finished in.
  if (before && (before.metadata as { lang?: string } | null)?.lang !== cartLangOf(locale)) {
    await sdk.store.carts.$id
      .mutate({ $id: id, metadata: { ...(before.metadata ?? {}), lang: cartLangOf(locale) }, fetchOptions: { headers } })
      .catch(() => null);
  }
  const optionSeller = new Map<string, string>();
  try {
    const opts = await listCartShippingMethods(id, false);
    for (const o of (opts ?? []) as any[]) if (o.seller_name) optionSeller.set(o.id, o.seller_name);
  } catch {}

  const res = await sdk.store.carts.$id.complete
    .mutate({ $id: id, fetchOptions: { headers: { ...headers, ...passHeaders } } })
    .then(data => ({ ok: true, error: null as { message: string; status?: number } | null, data: data as any }))
    .catch((error: any) => {
      // Plain object: an Error instance cannot be handed back to the browser. A 403 means the API has checkout
      // switched off for this visitor (no pass, or a wrong one): show its message, or the Turkish notice.
      const status = typeof error?.status === 'number' ? error.status : undefined;
      return {
        ok: false,
        error: { status, message: refusalText({ status, message: error?.message }, previewText, t('checkout.orderFailed'), lang === 'tr') } as { message: string; status?: number } | null,
        data: null as any
      };
    });

  const cartCacheTag = await getCacheTag('carts');
  revalidateTag(cartCacheTag, { expire: 0 });

  if (res.data?.type === 'cart' && res.data?.error) {
    return { ok: false, error: { message: String(res.data.error.message || t('checkout.paymentDeclined')) }, data: null as any };
  }

  if (res.data?.order_group) {
    const group = res.data.order_group;
    revalidatePath('/user/orders');
    await removeCartId();
    const signedIn = 'authorization' in headers;
    // The shopper's emails follow the language they finished in.
    if (signedIn) await syncCustomerLang(cartLangOf(locale));
    if (before) {
      try {
        const jar = await nextCookies();
        jar.set('_cp_last_order', JSON.stringify(snapshotOf(before, group, optionSeller, locale)), {
          maxAge: 60 * 60 * 6,
          httpOnly: true,
          sameSite: 'lax',
          path: '/',
          secure: process.env.NODE_ENV === 'production'
        });
      } catch {}
    }
    redirect(signedIn ? `/${locale}/user/orders/${group.id}` : `/${locale}/order/${group.id}/confirmed`);
  }

  return res;
}

export async function updateRegion(countryCode: string, currentPath: string) {
  const cartId = await getCartId();
  const region = await getRegion(countryCode);

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`);
  }

  if (cartId) {
    await updateCart({ region_id: region.id });
    const cartCacheTag = await getCacheTag('carts');
    revalidateTag(cartCacheTag, { expire: 0 });
  }

  const regionCacheTag = await getCacheTag('regions');
  revalidateTag(regionCacheTag, { expire: 0 });

  const productsCacheTag = await getCacheTag('products');
  revalidateTag(productsCacheTag, { expire: 0 });

  redirect(`/${countryCode}${currentPath}`);
}

export async function updateRegionWithValidation(
  countryCode: string,
  currentPath: string
): Promise<{ removedItems: string[]; newPath: string }> {
  const cartId = await getCartId();
  const region = await getRegion(countryCode);

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`);
  }

  let removedItems: string[] = [];

  if (cartId) {
    const headers = {
      ...(await getAuthHeaders())
    };

    try {
      await updateCart({ region_id: region.id });
    } catch (error: any) {
      if (!error?.message?.includes('do not have a price')) {
        throw error;
      }

      const problematicVariantIds = parseVariantIdsFromError(error.message);

      if (!problematicVariantIds.length) {
        throw new Error('Failed to parse variant IDs from error');
      }

      try {
        const { cart } = await sdk.store.carts.$id.query({
          $id: cartId,
          fields: '*items',
          fetchOptions: { headers, cache: 'no-cache' }
        });

        for (const variantId of problematicVariantIds) {
          const item = cart?.items?.find(item => item.variant_id === variantId);
          if (item) {
            try {
              await sdk.store.carts.$id.lineItems.$lineId.delete({
                $id: cart.id,
                $lineId: item.id,
                fetchOptions: { headers }
              });
              removedItems.push(item.product_title || 'Unknown product');
            } catch (deleteError) {
              // ignore individual delete failures and continue removing the rest
            }
          }
        }

        if (removedItems.length > 0) {
          await updateCart({ region_id: region.id });
        }
      } catch (fetchError) {
        throw new Error('Failed to handle incompatible cart items');
      }
    }

    const cartCacheTag = await getCacheTag('carts');
    revalidateTag(cartCacheTag, { expire: 0 });
  }

  const regionCacheTag = await getCacheTag('regions');
  revalidateTag(regionCacheTag, { expire: 0 });

  const productsCacheTag = await getCacheTag('products');
  revalidateTag(productsCacheTag, { expire: 0 });

  return {
    removedItems,
    newPath: `/${countryCode}${currentPath}`
  };
}

export async function listCartOptions() {
  const cartId = await getCartId();
  const headers = {
    ...(await getAuthHeaders())
  };
  const next = {
    ...(await getCacheOptions('shippingOptions'))
  };

  return await (sdk.store.shippingOptions.query({
    cart_id: cartId,
    fetchOptions: { headers, next, cache: 'force-cache' }
  } as never) as unknown as Promise<{
    shipping_options: HttpTypes.StoreCartShippingOption[];
  }>);
}
