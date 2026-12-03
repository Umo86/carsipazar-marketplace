import { Suspense } from 'react';

import { Metadata } from 'next';
import Link from 'next/link';

import PaymentWrapper from '@/components/organisms/PaymentContainer/PaymentWrapper';
import { CartAddressSection } from '@/components/sections/CartAddressSection/CartAddressSection';
import CartPaymentSection from '@/components/sections/CartPaymentSection/CartPaymentSection';
import CartReview from '@/components/sections/CartReview/CartReview';
import CartShippingMethodsSection from '@/components/sections/CartShippingMethodsSection/CartShippingMethodsSection';
import { retrieveCart } from '@/lib/data/cart';
import { hasCheckoutPass } from '@/lib/data/checkout-pass';
import { PREVIEW_MODE } from '@/lib/flow';
import { retrieveCustomer } from '@/lib/data/customer';
import { listCartShippingMethods } from '@/lib/data/fulfillment';
import { listCartPaymentMethods } from '@/lib/data/payment';
import { getMessages } from '@/lib/i18n/server';
import { pageMetadata } from '@/lib/i18n/meta';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const base = await pageMetadata(params, { title: 'checkout.title', description: 'checkout.title', path: '/checkout', noindex: true });
  return base;
}

export default async function CheckoutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { t } = getMessages((await params).locale);
  return (
    <Suspense
      fallback={
        <main className="wrap py-10" data-testid="checkout-page-loading">
          <p className="text-soft" role="status">{t('checkout.loading')}</p>
        </main>
      }
    >
      <CheckoutPageContent params={params} />
    </Suspense>
  );
}

async function CheckoutPageContent({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const { t } = getMessages(locale);
  const cart = await retrieveCart();

  if (!cart || !(cart.items?.length ?? 0)) {
    return (
      <main className="wrap py-12" data-testid="checkout-page">
        <h1 className="heading-lg">{t('checkout.title')}</h1>
        <p className="mt-3 text-soft">{t('checkout.emptyBag')}</p>
        <Link href={`/${locale}/categories`} className="btn btn-primary mt-6">
          {t('bag.startShopping')}
        </Link>
      </main>
    );
  }

  const shippingMethods = await listCartShippingMethods(cart.id, false);
  const paymentMethods = await listCartPaymentMethods(cart.region?.id ?? '');
  const customer = await retrieveCustomer();
  // Decided here, on the server: in preview mode only a browser holding the owner's pass gets a working checkout.
  const hasPass = await hasCheckoutPass();
  const checkoutOpen = !PREVIEW_MODE || hasPass;

  return (
    <PaymentWrapper cart={cart} stripeAvailable={!!paymentMethods?.some(p => p.id.startsWith('pp_stripe'))}>
      <main className="wrap py-8 md:py-12" data-testid="checkout-page">
        <h1 className="heading-lg mb-8">{t('checkout.title')}</h1>
        {PREVIEW_MODE && hasPass ? (
          <p className="alert-line mb-8" data-testid="checkout-test-access">
            {t('preview.testAccess')}
          </p>
        ) : null}
        <div className="grid gap-10 lg:grid-cols-11 lg:gap-16">
          <div className="lg:col-span-6" data-testid="checkout-steps-container">
            <CartAddressSection cart={cart} customer={customer} />
            <CartShippingMethodsSection cart={cart} availableShippingMethods={shippingMethods as any} />
            <CartPaymentSection cart={cart} availablePaymentMethods={paymentMethods} />
          </div>
          <div className="lg:col-span-5" data-testid="checkout-review-container">
            <CartReview cart={cart} checkoutOpen={checkoutOpen} />
          </div>
        </div>
      </main>
    </PaymentWrapper>
  );
}
