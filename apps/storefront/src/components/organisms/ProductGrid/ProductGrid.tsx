import { HttpTypes } from '@medusajs/types';

import { ProductCard, ProductCardSkeleton } from '@/components/organisms/ProductCard/ProductCard';
import type { CardInfo } from '@/lib/data/offer-index';
import { cn } from '@/lib/utils';

/** 4 columns on desktop, 3 on tablet, 2 on mobile; 16px gap on mobile, 24px above. */
export const ProductGrid = ({
  products,
  className,
  priorityCount = 4,
  shops
}: {
  products: HttpTypes.StoreProduct[];
  className?: string;
  priorityCount?: number;
  shops?: Record<string, CardInfo>;
}) => (
  <ul
    className={cn('grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-6 md:gap-y-10 xl:grid-cols-4', className)}
    data-testid="product-grid"
  >
    {products.map((product, index) => (
      <li key={product.id}>
        <ProductCard product={product} info={shops?.[product.id]} priority={index < priorityCount} />
      </li>
    ))}
  </ul>
);

export const ProductGridSkeleton = ({ count = 8, className }: { count?: number; className?: string }) => (
  <ul
    aria-busy="true"
    className={cn('grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-6 md:gap-y-10 xl:grid-cols-4', className)}
    data-testid="product-grid-skeleton"
  >
    {Array.from({ length: count }, (_, index) => (
      <li key={index}>
        <ProductCardSkeleton />
      </li>
    ))}
  </ul>
);
