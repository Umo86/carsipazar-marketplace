import { Suspense } from 'react';

import { Metadata } from 'next';
import Link from 'next/link';

import PaymentWrapper from '@/components/organisms/PaymentContainer/PaymentWrapper';
import { CartAddressSection } from '@/components/sections/CartAddressSection/CartAddressSection';
import CartPaymentSection from '@/components/sections/CartPaymentSection/CartPaymentSection';
import CartReview from '@/components/sections/CartReview/CartReview';
import CartShippingMethodsSection from '@/components/sections/CartShippingMethodsSection/CartShippingMethodsSection';
import { retrieveCart } from '@/lib/data/cart';
import { retrieveCustomer } from '@/lib/data/customer';
import { listCartShippingMethods } from '@/lib/data/fulfillment';
import { listCartPaymentMethods } from '@/lib/data/payment';

export const metadata: Metadata = {
  title: 'Checkout',
  description: 'Checkout',
  robots: { index: false, follow: false }
};

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <main className="wrap py-10" data-testid="checkout-page-loading">
          <p className="text-soft" role="status">Loading checkout</p>
        </main>
      }
    >
      <CheckoutPageContent />
    </Suspense>
  );
}

async function CheckoutPageContent() {
  const cart = await retrieveCart();

  if (!cart || !(cart.items?.length ?? 0)) {
    return (
      <main className="wrap py-12" data-testid="checkout-page">
        <h1 className="heading-lg">Checkout</h1>
        <p className="mt-3 text-soft">Your bag is empty, so there is nothing to check out.</p>
        <Link href="/categories" className="btn btn-primary mt-6">
          Start shopping
        </Link>
      </main>
    );
  }

  const shippingMethods = await listCartShippingMethods(cart.id, false);
  const paymentMethods = await listCartPaymentMethods(cart.region?.id ?? '');
  const customer = await retrieveCustomer();

  return (
    <PaymentWrapper cart={cart} stripeAvailable={!!paymentMethods?.some(p => p.id.startsWith('pp_stripe'))}>
      <main className="wrap py-8 md:py-12" data-testid="checkout-page">
        <h1 className="heading-lg mb-8">Checkout</h1>
        <div className="grid gap-10 lg:grid-cols-11 lg:gap-16">
          <div className="lg:col-span-6" data-testid="checkout-steps-container">
            <CartAddressSection cart={cart} customer={customer} />
            <CartShippingMethodsSection cart={cart} availableShippingMethods={shippingMethods as any} />
            <CartPaymentSection cart={cart} availablePaymentMethods={paymentMethods} />
          </div>
          <div className="lg:col-span-5" data-testid="checkout-review-container">
            <CartReview cart={cart} />
          </div>
        </div>
      </main>
    </PaymentWrapper>
  );
}
