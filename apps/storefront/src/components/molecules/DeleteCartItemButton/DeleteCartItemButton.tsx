'use client';

import { useCartContext } from '@/components/providers';
import { useT } from '@/components/providers/Locale/LocaleProvider';
import { toast } from '@/lib/helpers/toast';

export const DeleteCartItemButton = ({ id, disabled, title }: { id: string; disabled?: boolean; title?: string }) => {
  const { removeCartItem } = useCartContext();
  const { t } = useT();

  const handleDelete = async (id: string) => {
    try {
      await removeCartItem(id);
    } catch (error) {
      console.error('Error deleting cart item:', error);
      toast.error({ title: t('bag.removeFailed') });
    }
  };

  const isBtnDisabled = disabled || !id || id.startsWith('optimistic:');

  return (
    <button
      type="button"
      className="btn-link inline-flex min-h-[44px] items-center px-1 disabled:opacity-40"
      onClick={() => handleDelete(id)}
      disabled={isBtnDisabled}
      aria-label={title ? t('bag.removeTitle', { title }) : t('bag.removeItem')}
      data-testid="cart-item-remove"
    >
      {t('bag.remove')}
    </button>
  );
};
