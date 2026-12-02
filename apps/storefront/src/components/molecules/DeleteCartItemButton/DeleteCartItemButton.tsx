'use client';

import { useCartContext } from '@/components/providers';
import { toast } from '@/lib/helpers/toast';

export const DeleteCartItemButton = ({ id, disabled, title }: { id: string; disabled?: boolean; title?: string }) => {
  const { removeCartItem } = useCartContext();

  const handleDelete = async (id: string) => {
    try {
      await removeCartItem(id);
    } catch (error) {
      console.error('Error deleting cart item:', error);
      toast.error({ title: 'We could not remove that item. Please try again.' });
    }
  };

  const isBtnDisabled = disabled || !id || id.startsWith('optimistic:');

  return (
    <button
      type="button"
      className="btn-link inline-flex min-h-[44px] items-center px-1 disabled:opacity-40"
      onClick={() => handleDelete(id)}
      disabled={isBtnDisabled}
      aria-label={title ? `Remove ${title} from your bag` : 'Remove item from your bag'}
      data-testid="cart-item-remove"
    >
      Remove
    </button>
  );
};
