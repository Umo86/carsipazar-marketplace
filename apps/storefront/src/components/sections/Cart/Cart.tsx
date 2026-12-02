'use client';

import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';
import { BagLine, ShopHeading } from '@/components/flow/BagLine';
import { CartEmpty } from '@/components/organisms/CartEmpty/CartEmpty';
import { CartSummary } from '@/components/organisms/CartSummary/CartSummary';
import { useCartContext } from '@/components/providers';
import { groupByShop } from '@/lib/flow-cart';
import { filterValidCartItems } from '@/lib/helpers/filter-valid-cart-items';

export const Cart = () => {
  const { cart, isLinePending } = useCartContext();
  const items = filterValidCartItems(cart?.items);

  if (!cart || !items.length) {
    return <CartEmpty />;
  }
  const currency = cart.currency_code || 'gbp';

  return (
    <>
      <div className="col-span-12 lg:col-span-7">
        {groupByShop({ items }).map(shop => (
          <section key={shop.key} className="mb-8" data-testid={`cart-items-seller-${shop.key}`} aria-label={`Items from ${shop.name}`}>
            <ShopHeading name={shop.name} handle={shop.handle} />
            <ul className="divide-y divide-line">
              {shop.items.map(item => (
                <BagLine key={item.id} item={item} currencyCode={currency} pending={isLinePending(item)} />
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="col-span-12 lg:col-span-4 lg:col-start-9">
        <div className="panel h-fit">
          <h2 className="heading-sm mb-4">Order summary</h2>
          <CartSummary
            item_total={cart.item_subtotal || 0}
            shipping_total={cart.shipping_subtotal || 0}
            total={cart.total || 0}
            currency_code={currency}
            tax={cart.tax_total || 0}
            discount_total={cart.discount_subtotal || 0}
            deliveryChosen={(cart.shipping_methods?.length ?? 0) > 0}
          />
          <LocalizedClientLink href="/checkout?step=address" className="btn btn-primary mt-6 w-full" data-testid="cart-checkout-button">
            Go to checkout
          </LocalizedClientLink>
        </div>
      </div>
    </>
  );
};
