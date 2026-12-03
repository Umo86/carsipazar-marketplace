'use client';

import { useCallback, useEffect, useState } from 'react';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { isStripeConnector } from '@/components/flow/stripe/ids';
import { useT } from '@/components/providers/Locale/LocaleProvider';
import { initiatePaymentSession } from '@/lib/data/cart';

import { isStripe as isStripeFunc, paymentInfoMap } from '../../../lib/constants';
import { StripeCardContainer } from '../../organisms/PaymentContainer/PaymentContainer';

const titleOf = (id: string, manual: string, card: string) => (id === 'pp_system_default' ? manual : isStripeConnector(id) ? card : paymentInfoMap[id]?.title || id);

const CartPaymentSection = ({ cart, availablePaymentMethods }: { cart: any; availablePaymentMethods: any[] | null }) => {
  const { t, locale } = useT();
  const activeSession = cart.payment_collection?.payment_sessions?.find((s: any) => s.status === 'pending');

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cardBrand, setCardBrand] = useState<string | null>(null);
  const [cardComplete, setCardComplete] = useState(false);
  const [selected, setSelected] = useState<string>(activeSession?.provider_id ?? '');

  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const isOpen = searchParams.get('step') === 'payment';

  const hasDelivery = (cart.shipping_methods?.length ?? 0) > 0;
  const paymentReady = !!activeSession && hasDelivery;

  const createQueryString = useCallback(
    (name: string, value: string) => {
      const params = new URLSearchParams(searchParams);
      params.set(name, value);
      return params.toString();
    },
    [searchParams]
  );

  const methods = availablePaymentMethods ?? [];
  // With one payment method there is nothing to choose: select it.
  useEffect(() => {
    if (isOpen && !selected && methods.length === 1) setSelected(methods[0].id);
  }, [isOpen, selected, methods]);

  const handleSubmit = async () => {
    setIsLoading(true);
    setError(null);
    try {
      if (activeSession?.provider_id !== selected) {
        const res = await initiatePaymentSession(cart, { provider_id: selected }, locale);
        if (!res.ok) {
          // A 403 carries the API's own message (or the Turkish preview notice): show it as it is.
          setError(res.status === 403 ? res.message : isStripeConnector(selected) ? t('stripe.unavailable') : res.message || t('checkout.paymentFailed'));
          return;
        }
      }
      router.push(pathname + '?' + createQueryString('step', 'review'), { scroll: false });
      router.refresh();
    } catch (err: any) {
      setError(isStripeConnector(selected) ? t('stripe.unavailable') : t('checkout.paymentFailed'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => setError(null), [isOpen]);

  const isStripeSelected = isStripeFunc(selected);

  return (
    <section className={`step ${isOpen ? '' : 'step-collapsed'}`} aria-labelledby="step-payment" data-testid="checkout-step-payment">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="step-payment" className="step-title">
          {t('checkout.step3')}
        </h2>
        {!isOpen && paymentReady ? (
          <button type="button" className="btn-link" onClick={() => router.push(pathname + '?' + createQueryString('step', 'payment'), { scroll: false })} data-testid="checkout-payment-edit-button">
            {t('checkout.edit')}
          </button>
        ) : null}
      </div>

      {isOpen ? (
        <div className="mt-5">
          <fieldset>
            <legend className="sr-only">{t('checkout.paymentMethod')}</legend>
            <div className="space-y-2">
              {methods.length === 0 ? <p className="text-soft">{t('checkout.noPayment')}</p> : null}
              {methods.map(m =>
                isStripeFunc(m.id) ? (
                  <StripeCardContainer
                    key={m.id}
                    paymentProviderId={m.id}
                    selectedPaymentOptionId={selected}
                    onSelect={() => setSelected(m.id)}
                    paymentInfoMap={paymentInfoMap}
                    setCardBrand={setCardBrand}
                    setError={setError}
                    setCardComplete={setCardComplete}
                  />
                ) : (
                  <label key={m.id} className={`flex min-h-[44px] cursor-pointer items-center gap-3 border px-4 py-3 ${selected === m.id ? 'border-ink' : 'border-line-strong'}`}>
                    <input type="radio" name="payment" className="h-4 w-4 accent-[#111]" checked={selected === m.id} onChange={() => setSelected(m.id)} data-testid={`payment-option-${m.id}`} />
                    <span className="flex-1">
                      <span className="block">{titleOf(m.id, t('checkout.manualPayment'), t('stripe.cardTitle'))}</span>
                      {m.id === 'pp_system_default' ? <span className="block text-[13px] text-soft">{t('checkout.noCardNeeded')}</span> : isStripeConnector(m.id) ? <span className="block text-[13px] text-soft">{t('checkout.cardNextStep')}</span> : null}
                    </span>
                  </label>
                )
              )}
            </div>
          </fieldset>
          <div role="alert">{error ? <p className="alert-line alert-error mt-4" data-testid="payment-method-error-message">{error}</p> : null}</div>
          <button type="button" className="btn btn-primary mt-6" onClick={handleSubmit} disabled={isLoading || !selected || (isStripeSelected && !cardComplete)} data-testid="continue-to-review">
            {isLoading ? t('checkout.saving') : t('checkout.continueToReview')}
          </button>
        </div>
      ) : paymentReady ? (
        <p className="mt-3 text-soft" data-testid="payment-method-summary">
          {titleOf(activeSession.provider_id, t('checkout.manualPayment'), t('stripe.cardTitle'))}
          {isStripeFunc(selected) && cardBrand ? `, ${cardBrand}` : ''}
        </p>
      ) : (
        <p className="step-hint mt-1">{hasDelivery ? t('checkout.choosePay') : t('checkout.choosePayLater')}</p>
      )}
    </section>
  );
};

export default CartPaymentSection;
