'use client';

import { BagLine, ShopHeading } from '@/components/flow/BagLine';
import { useT } from '@/components/providers/Locale/LocaleProvider';
import { CartSummary } from '@/components/organisms/CartSummary/CartSummary';
import { PromoCode } from '@/components/organisms/PromoCode/PromoCode';
import { groupByShop } from '@/lib/flow-cart';
import { filterValidCartItems } from '@/lib/helpers/filter-valid-cart-items';

import PaymentButton from './PaymentButton';

const Review = ({ cart, checkoutOpen }: { cart: any; checkoutOpen: boolean }) => {
  const { t } = useT();
  const sellerCount = new Set((cart?.items ?? []).map((i: any) => i.offer?.seller_id).filter(Boolean)).size;
  const allSellersHaveShipping = cart.shipping_methods.length > 0 && cart.shipping_methods.length >= sellerCount;
  const previousStepsCompleted = !!cart.shipping_address && allSellersHaveShipping && !!cart.payment_collection?.payment_sessions?.length;
  const items = filterValidCartItems(cart.items);

  return (
    <div className="panel" data-testid="checkout-summary">
      <h2 className="heading-sm mb-2">{t('checkout.yourOrder')}</h2>
      {groupByShop({ items }, t('common.shop')).map(shop => (
        <section key={shop.key} className="mt-4" aria-label={t('bag.itemsFrom', { name: shop.name })}>
          <ShopHeading name={shop.name} handle={shop.handle} />
          <ul className="divide-y divide-line">
            {shop.items.map(item => (
              <BagLine key={item.id} item={item} currencyCode={cart.currency_code} size="review" editable={false} />
            ))}
          </ul>
        </section>
      ))}

      <div className="mt-6 border-t border-line-strong pt-4">
        <PromoCode cart={cart} />
      </div>

      <div className="mt-6">
        <CartSummary
          item_total={cart?.item_subtotal || 0}
          shipping_total={cart?.shipping_subtotal || 0}
          total={cart?.total || 0}
          currency_code={cart?.currency_code || ''}
          tax={cart?.tax_total || 0}
          discount_total={cart?.discount_total || 0}
          deliveryChosen={(cart.shipping_methods?.length ?? 0) > 0}
        />
      </div>

      <div className="mt-6">
        <PaymentButton cart={cart} checkoutOpen={checkoutOpen} ready={!!previousStepsCompleted} data-testid="submit-order-button" />
      </div>
    </div>
  );
};

export default Review;
