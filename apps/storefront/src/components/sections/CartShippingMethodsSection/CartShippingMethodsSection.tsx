'use client';

import { useEffect, useMemo, useState, type FC } from 'react';

import type { HttpTypes } from '@medusajs/types';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { useLocale, useT } from '@/components/providers/Locale/LocaleProvider';
import { deliveryDescription, deliveryName } from '@/lib/i18n/catalogue';
import { setShippingMethod } from '@/lib/data/cart';
import { calculatePriceForShippingOption } from '@/lib/data/fulfillment';
import { convertToLocale } from '@/lib/helpers/money';

export type StoreCardShippingMethod = HttpTypes.StoreCartShippingOption & {
  seller_id?: string;
  seller_name?: string;
  service_zone?: {
    fulfillment_set: {
      type: string;
    };
  };
};

type Option = StoreCardShippingMethod & { rules?: any; price_type: string; id: string; amount?: number; type?: { label?: string; description?: string } };

type ShippingProps = {
  cart: any;
  availableShippingMethods: Option[] | null;
};

const CartShippingMethodsSection: FC<ShippingProps> = ({ cart, availableShippingMethods }) => {
  const { t } = useT();
  const locale = useLocale();
  const [calculated, setCalculated] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const isOpen = searchParams.get('step') === 'delivery';
  const currency = cart.currency_code;

  const options = useMemo(
    () => (availableShippingMethods ?? []).filter(sm => sm.rules?.find((r: any) => r.attribute === 'is_return')?.value !== 'true'),
    [availableShippingMethods]
  );

  useEffect(() => {
    const calc = options.filter(o => o.price_type === 'calculated');
    if (!calc.length) return;
    Promise.allSettled(calc.map(o => calculatePriceForShippingOption(o.id, cart.id))).then(res => {
      const map: Record<string, number> = {};
      res.forEach(r => {
        if (r.status === 'fulfilled' && r.value) map[r.value.id] = r.value.amount!;
      });
      setCalculated(map);
    });
  }, [options, cart.id]);

  const priceOf = (o: Option) => (o.price_type === 'flat' ? Number(o.amount) : calculated[o.id]);

  // Group by shop; each shop's options cheapest first.
  const shops = useMemo(() => {
    const map = new Map<string, { id: string; name: string; options: Option[] }>();
    for (const o of options) {
      const price = priceOf(o);
      if (price === undefined || isNaN(price)) continue;
      const id = o.seller_id ?? 'x';
      if (!map.has(id)) map.set(id, { id, name: o.seller_name ?? t('common.shop'), options: [] });
      map.get(id)!.options.push(o);
    }
    for (const s of map.values()) s.options.sort((a, b) => priceOf(a) - priceOf(b));
    return [...map.values()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options, calculated]);

  const selectedFor = (shop: { options: Option[] }) => {
    const ids = new Set(shop.options.map(o => o.id));
    return (cart.shipping_methods ?? []).find((m: any) => m.shipping_option_id && ids.has(m.shipping_option_id));
  };

  const allChosen = shops.length > 0 && shops.every(s => !!selectedFor(s));
  const hasAddress = !!cart.shipping_address?.address_1;
  const chosenAny = (cart.shipping_methods?.length ?? 0) > 0;

  const choose = async (optionId: string) => {
    setError(null);
    setBusy(optionId);
    try {
      const res = await setShippingMethod({ cartId: cart.id, shippingMethodId: optionId });
      if (!res.ok) setError((res.error as any)?.message || t('checkout.deliveryFailed'));
    } catch (e: any) {
      setError(e?.message?.replace('Error setting up the request: ', '') || t('checkout.deliveryFailed'));
    } finally {
      setBusy(null);
      router.refresh();
    }
  };

  const collapsedClass = isOpen ? '' : 'step-collapsed';

  return (
    <section className={`step ${collapsedClass}`} aria-labelledby="step-delivery" data-testid="checkout-step-delivery">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="step-delivery" className="step-title">
          {t('checkout.step2')}
        </h2>
        {!isOpen && chosenAny && hasAddress ? (
          <button type="button" className="btn-link" onClick={() => router.replace(pathname + '?step=delivery')}>
            {t('checkout.edit')}
          </button>
        ) : null}
      </div>

      {isOpen ? (
        <div className="mt-5" data-testid="delivery-options-container">
          {shops.length === 0 ? (
            <p className="text-soft">{t('checkout.noDelivery')}</p>
          ) : (
            <div className="space-y-6">
              {shops.map(shop => {
                const sel = selectedFor(shop);
                return (
                  <fieldset key={shop.id} data-testid="delivery-shop">
                    <legend className="heading-xs mb-2">{t('checkout.deliveryFrom', { name: shop.name })}</legend>
                    <div className="space-y-2">
                      {shop.options.map(o => {
                        const checked = sel?.shipping_option_id === o.id;
                        return (
                          <label
                            key={o.id}
                            className={`flex min-h-[44px] cursor-pointer items-center gap-3 border px-4 py-3 ${checked ? 'border-ink' : 'border-line-strong'}`}
                          >
                            <input
                              type="radio"
                              name={`delivery-${shop.id}`}
                              checked={checked}
                              disabled={busy !== null}
                              onChange={() => choose(o.id)}
                              className="h-4 w-4 accent-[#111]"
                              data-testid="delivery-option"
                            />
                            <span className="flex-1">
                              <span className="block">{deliveryName(locale, o.name)}</span>
                              {o.type?.description ? <span className="block text-[13px] text-soft">{deliveryDescription(locale, o.type.description)}</span> : null}
                            </span>
                            <span className="price">{convertToLocale({ amount: priceOf(o), currency_code: currency })}</span>
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                );
              })}
            </div>
          )}
          <div role="alert">{error ? <p className="alert-line alert-error mt-4" data-testid="delivery-option-error-message">{error}</p> : null}</div>
          <button
            type="button"
            className="btn btn-primary mt-6"
            disabled={!allChosen || busy !== null}
            onClick={() => router.push(pathname + '?step=payment', { scroll: false })}
            data-testid="continue-to-payment"
          >
            {t('checkout.continueToPayment')}
          </button>
        </div>
      ) : chosenAny ? (
        <ul className="mt-3 space-y-1 text-soft" data-testid="delivery-summary">
          {shops.map(shop => {
            const sel = selectedFor(shop);
            if (!sel) return null;
            return (
              <li key={shop.id}>
                <span className="text-ink">{shop.name}:</span> {deliveryName(locale, sel.name)}, {convertToLocale({ amount: sel.amount ?? 0, currency_code: currency })}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="step-hint mt-1">{hasAddress ? t('checkout.chooseDelivery') : t('checkout.chooseDeliveryLater')}</p>
      )}
    </section>
  );
};

export default CartShippingMethodsSection;
