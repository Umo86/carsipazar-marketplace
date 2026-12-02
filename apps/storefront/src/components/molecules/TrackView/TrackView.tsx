'use client';

import { useEffect } from 'react';

import { HttpTypes } from '@medusajs/types';

import { useRecentlyViewed } from '@/hooks/useRecentlyViewed';

/**
 * Drop this on the product page: <TrackView product={product} />.
 * It renders nothing and saves the product to the shopper's "Recently viewed" list.
 */
export function TrackView({ product }: { product: HttpTypes.StoreProduct }) {
  const { add } = useRecentlyViewed();
  const id = product?.id;

  useEffect(() => {
    if (!product?.id) return;
    add({
      id: product.id,
      handle: product.handle,
      title: product.title,
      thumbnail: product.thumbnail,
      variants: (product.variants ?? []).map((v) => ({
        id: v.id,
        calculated_price: (v as { calculated_price?: unknown }).calculated_price
      }))
    });
    // Save once per product page view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  return null;
}
