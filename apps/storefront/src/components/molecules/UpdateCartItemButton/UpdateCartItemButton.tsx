'use client';

import { useState } from 'react';

import { useCartContext } from '@/components/providers';
import { useT } from '@/components/providers/Locale/LocaleProvider';
import { MinusThinIcon, PlusIcon } from '@/icons';
import { toast } from '@/lib/helpers/toast';
import { cn } from '@/lib/utils';

const MAX_QUANTITY = 99;

export const UpdateCartItemButton = ({
  quantity,
  lineItemId,
  max,
  compact = false
}: {
  quantity: number;
  lineItemId: string;
  /** Stock left, when known. The plus button stops here. */
  max?: number;
  compact?: boolean;
}) => {
  const { updateCartItem } = useCartContext();
  const { t } = useT();
  const [message, setMessage] = useState<string | null>(null);
  const isOptimisticLine = !lineItemId || lineItemId.startsWith('optimistic:');
  const limit = Math.min(MAX_QUANTITY, typeof max === 'number' ? Math.max(max, 1) : MAX_QUANTITY);

  const handleQuantityChange = async (newQuantity: number) => {
    if (newQuantity < 1 || newQuantity > limit) return;
    setMessage(null);
    try {
      await updateCartItem(lineItemId, newQuantity);
    } catch (error: unknown) {
      const text =
        error instanceof Error && error.message && !/unexpected response|server components render/i.test(error.message)
          ? error.message.replace('Error setting up the request: ', '')
          : t('bag.qtyUnavailable');
      setMessage(text);
      toast.error({ title: t('bag.notUpdated'), description: text });
    }
  };

  const buttonClassName = cn(
    'flex cursor-pointer items-center justify-center disabled:cursor-not-allowed disabled:opacity-40',
    compact ? 'h-9 w-9' : 'h-11 w-11'
  );

  return (
    <div>
      <div
        aria-label={t("bag.quantity")}
        role="group"
        className={cn('inline-flex items-center border border-line-strong', !compact && 'mt-2')}
        data-testid="cart-item-quantity"
      >
        <button
          type="button"
          aria-label={t("bag.decrease")}
          className={buttonClassName}
          disabled={isOptimisticLine || quantity <= 1}
          onClick={() => handleQuantityChange(quantity - 1)}
          data-testid="cart-item-quantity-decrease"
        >
          <MinusThinIcon size={compact ? 14 : 16} />
        </button>
        <span aria-live="polite" role="status" className="w-8 text-center text-[14px] tabular-nums" data-testid="cart-item-quantity-value">
          {quantity}
        </span>
        <button
          type="button"
          aria-label={t("bag.increase")}
          className={buttonClassName}
          disabled={isOptimisticLine || quantity >= limit}
          onClick={() => handleQuantityChange(quantity + 1)}
          data-testid="cart-item-quantity-increase"
        >
          <PlusIcon size={compact ? 14 : 16} />
        </button>
      </div>
      {typeof max === 'number' && quantity >= limit ? (
        <p className="mt-1 text-[13px] text-soft" data-testid="cart-item-max">
          {t('bag.maxReached')}
        </p>
      ) : null}
      <p role="alert" className="mt-1 text-[13px] text-sale" data-testid="cart-item-error">
        {message}
      </p>
    </div>
  );
};
