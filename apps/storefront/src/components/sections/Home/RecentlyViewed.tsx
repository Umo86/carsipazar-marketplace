'use client';

import { HttpTypes } from '@medusajs/types';

import { ProductCard } from '@/components/organisms/ProductCard/ProductCard';
import { ScrollCarousel } from '@/components/organisms/ScrollCarousel/ScrollCarousel';
import { useRecentlyViewed } from '@/hooks/useRecentlyViewed';

/** Products the shopper looked at recently (kept in their browser). Renders nothing when there are none. */
export function RecentlyViewed({ heading }: { heading: string }) {
  const { items } = useRecentlyViewed();
  if (!items.length) return null;
  return (
    <ScrollCarousel heading={heading} data-testid="recently-viewed">
      {items.map((p) => (
        <ProductCard
          key={p.handle}
          product={p as unknown as HttpTypes.StoreProduct}
          className="w-full min-w-0 lg:w-full"
        />
      ))}
    </ScrollCarousel>
  );
}
