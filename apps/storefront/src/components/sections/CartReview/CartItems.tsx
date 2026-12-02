import { NO_SELLER_ID } from "@/const"
import { SITE_NAME } from "@/lib/site"
import { HttpTypes } from '@medusajs/types';

import { CartItemsHeader } from '@/components/cells/CartItemsHeader/CartItemsHeader';
import { CartItemsProducts } from '@/components/cells/CartItemsProducts/CartItemsProducts';

export const CartItems = ({ cart }: { cart: HttpTypes.StoreCart | null }) => {
  if (!cart) return null;

  const groupedItems: any = groupItemsBySeller(cart);

  return Object.keys(groupedItems).map(key => (
    <div
      key={key}
      className="mb-4"
    >
      <CartItemsHeader seller={groupedItems[key]?.seller} />
      <CartItemsProducts
        delete_item={false}
        change_quantity={false}
        products={groupedItems[key].items || []}
        currency_code={cart.currency_code}
      />
    </div>
  ));
};

function groupItemsBySeller(cart: HttpTypes.StoreCart) {
  const groupedBySeller: any = {};

  cart.items?.forEach((item: any) => {
    const seller = item.offer?.seller;
    if (seller) {
      if (!groupedBySeller[seller.id]) {
        groupedBySeller[seller.id] = {
          seller: { ...seller, photo: seller.photo ?? seller.logo },
          items: []
        };
      }
      groupedBySeller[seller.id].items.push(item);
    } else {
      if (!groupedBySeller[NO_SELLER_ID]) {
        groupedBySeller[NO_SELLER_ID] = {
          seller: {
            name: SITE_NAME,
            id: NO_SELLER_ID,
            photo: '/images/placeholder.svg',
            created_at: new Date()
          },
          items: []
        };
      }
      groupedBySeller[NO_SELLER_ID].items.push(item);
    }
  });

  return groupedBySeller;
}
