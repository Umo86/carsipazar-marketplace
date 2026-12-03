'use client';

import { useContext, useMemo, useState } from 'react';

import { HttpTypes } from '@medusajs/types';
import { CardElement, useElements, useStripe } from '@stripe/react-stripe-js';
import type { StripeCardElementOptions } from '@stripe/stripe-js';
import { usePathname } from 'next/navigation';

import { StripeContext } from '@/components/organisms/PaymentContainer/StripeWrapper';
import { placeOrder } from '@/lib/data/cart';

import { CARD_UNAVAILABLE } from './ids';

/**
 * Review step for the Mercur Stripe connector: card details and "Place order" in one place.
 * The card is only authorised here (the PaymentIntent uses manual capture); the marketplace
 * captures it later, once the shops have dispatched. One charge covers every shop in the bag.
 */
export function StripeCardPay({ cart, notReady }: { cart: HttpTypes.StoreCart; notReady: boolean }) {
  const stripeReady = useContext(StripeContext);
  if (!stripeReady) {
    return (
      <>
        <button type="button" disabled className="btn btn-primary w-full" data-testid="submit-order-button">
          Place order
        </button>
        <p className="alert-line alert-error mt-3" role="alert" data-testid="stripe-unavailable">
          {CARD_UNAVAILABLE}
        </p>
      </>
    );
  }
  return <CardForm cart={cart} notReady={notReady} />;
}

function CardForm({ cart, notReady }: { cart: HttpTypes.StoreCart; notReady: boolean }) {
  const stripe = useStripe();
  const elements = useElements();
  const locale = usePathname().split('/')[1];
  const [complete, setComplete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const session = cart.payment_collection?.payment_sessions?.find(s => s.status === 'pending');

  const options: StripeCardElementOptions = useMemo(
    () => ({
      hidePostalCode: true,
      style: { base: { fontFamily: 'Outfit Variable, Helvetica Neue, Arial, sans-serif', fontSize: '15px', color: '#111111', '::placeholder': { color: '#5f5f5f' } } },
      classes: { base: 'field-input' }
    }),
    []
  );

  const pay = async () => {
    const card = elements?.getElement(CardElement);
    const secret = session?.data?.client_secret as string | undefined;
    if (!stripe || !card || !secret) {
      setError(CARD_UNAVAILABLE);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const a = cart.billing_address;
      const { error: stripeError, paymentIntent } = await stripe.confirmCardPayment(secret, {
        payment_method: {
          card,
          billing_details: {
            name: [a?.first_name, a?.last_name].filter(Boolean).join(' ') || undefined,
            email: cart.email ?? undefined,
            phone: a?.phone ?? undefined,
            address: {
              line1: a?.address_1 ?? undefined,
              line2: a?.address_2 ?? undefined,
              city: a?.city ?? undefined,
              postal_code: a?.postal_code ?? undefined,
              country: a?.country_code?.toUpperCase() ?? undefined
            }
          }
        }
      });
      const status = (stripeError?.payment_intent ?? paymentIntent)?.status;
      if (status !== 'requires_capture' && status !== 'succeeded') {
        setError(stripeError?.message || 'The payment did not go through.');
        return;
      }
      const res = await placeOrder(locale);
      if (res && !res.ok) setError(res.error?.message || 'We could not place your order.');
    } catch (e: any) {
      if (e?.message !== 'NEXT_REDIRECT' && !String(e?.digest || '').startsWith('NEXT_REDIRECT')) {
        setError('We could not place your order.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="mb-4">
        <p className="field-label">Card details</p>
        <CardElement
          options={options}
          onChange={e => {
            setComplete(e.complete);
            setError(e.error?.message || null);
          }}
        />
      </div>
      <button type="button" disabled={notReady || busy || !complete || !stripe} onClick={pay} className="btn btn-primary w-full" data-testid="submit-order-button">
        {busy ? 'Placing your order' : 'Place order'}
      </button>
      <div role="alert">{error ? <p className="alert-line alert-error mt-3" data-testid="stripe-payment-error-message">{error}</p> : null}</div>
    </>
  );
}
