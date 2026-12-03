'use client';

import { useState, useTransition } from 'react';

import { useT } from '@/components/providers/Locale/LocaleProvider';
import { applyPromotions, deletePromotionCode } from '@/lib/data/cart';
import { toast } from '@/lib/helpers/toast';

export const PromoCode = ({ cart }: { cart: any; defaultOpen?: boolean }) => {
  const { t } = useT();
  const [promoCode, setPromoCode] = useState('');
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  const apply = () => {
    if (!promoCode.trim() || isPending) return;
    setMessage(null);
    startTransition(async () => {
      const result = await applyPromotions([promoCode.trim()]);
      if (!result.success) return setMessage(result.error || t('promo.notApplied'));
      if (!result.applied) return setMessage(t('promo.notFound'));
      toast.success({ title: t('promo.applied') });
      setPromoCode('');
    });
  };

  const remove = (code: string) => {
    if (isPending) return;
    startTransition(async () => {
      try {
        await deletePromotionCode(code);
        toast.success({ title: t('promo.removed') });
      } catch {
        setMessage(t('promo.removeFailed'));
      }
    });
  };

  return (
    <details className="group" open={!!cart?.promotions?.length || undefined}>
      <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between text-[15px] font-medium">
        <span>{t('promo.title')}</span>
        <span aria-hidden="true" className="text-soft group-open:hidden">+</span>
        <span aria-hidden="true" className="hidden text-soft group-open:inline">&minus;</span>
      </summary>
      <div className="pb-2 pt-2">
        {!cart?.promotions?.length ? (
          <form
            className="flex items-start gap-2"
            onSubmit={e => {
              e.preventDefault();
              apply();
            }}
          >
            <div className="flex-1">
              <label htmlFor="promo" className="sr-only">
                {t('promo.title')}
              </label>
              <input id="promo" className="field-input" value={promoCode} onChange={e => { setPromoCode(e.target.value); setMessage(null); }} placeholder={t('promo.placeholder')} aria-invalid={message ? 'true' : undefined} />
            </div>
            <button type="submit" className="btn btn-secondary" disabled={isPending || !promoCode.trim()}>
              {t('promo.apply')}
            </button>
          </form>
        ) : (
          cart.promotions.map((promo: any) => (
            <div key={promo.id} className="flex items-center justify-between py-1">
              <span>{promo.code}</span>
              <button type="button" onClick={() => remove(promo.code)} disabled={isPending} className="btn-link">
                {t('promo.remove')}
              </button>
            </div>
          ))
        )}
        <p role="alert" className="mt-2 text-[13px] text-sale">{message}</p>
      </div>
    </details>
  );
};
