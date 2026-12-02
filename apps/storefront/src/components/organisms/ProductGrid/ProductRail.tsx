import { HttpTypes } from '@medusajs/types';

import { Rail } from '@/components/molecules/Rail/Rail';
import type { CardInfo } from '@/lib/data/offer-index';
import { ProductCard } from '@/components/organisms/ProductCard/ProductCard';

/** A heading and a sideways-scrolling row of product cards. Renders nothing when there are no products. */
export const ProductRail = ({
  title,
  products,
  shops,
  headingAs: Heading = 'h2',
  action
}: {
  title: string;
  products: HttpTypes.StoreProduct[];
  shops?: Record<string, CardInfo>;
  headingAs?: 'h2' | 'h3';
  action?: React.ReactNode;
}) =>
  products.length ? (
    <section aria-label={title} className="py-8" data-testid="product-rail">
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <Heading className="heading-md">{title}</Heading>
        {action}
      </div>
      <Rail label={title}>
        {products.map((product) => (
          <ProductCard key={product.id} product={product} info={shops?.[product.id]} sizes="(min-width: 1024px) 22vw, 44vw" />
        ))}
      </Rail>
    </section>
  ) : null;
