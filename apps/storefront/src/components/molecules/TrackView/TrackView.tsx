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
      metadata:
        typeof product.metadata?.title_tr === 'string' || typeof product.metadata?.title_en === 'string'
          ? {
              ...(typeof product.metadata?.title_tr === 'string' ? { title_tr: product.metadata.title_tr } : {}),
              ...(typeof product.metadata?.title_en === 'string' ? { title_en: product.metadata.title_en } : {})
            }
          : null,
      thumbnail: product.thumbnail
    });
    // Save once per product page view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  return null;
}
