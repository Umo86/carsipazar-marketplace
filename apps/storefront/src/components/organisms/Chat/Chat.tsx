'use client';

import { useState } from 'react';

import { HttpTypes } from '@medusajs/types';

import { Button } from '@/components/atoms/Button/Button';
import dynamic from 'next/dynamic';

const ChatBox = dynamic(() => import('@/components/cells/ChatBox/ChatBox').then(m => m.ChatBox), { ssr: false });
import { useT } from '@/components/providers/Locale/LocaleProvider';
import { localTitle } from '@/lib/i18n/local-text';
import { Modal } from '@/components/molecules/Modal/Modal';
import { MessageIcon } from '@/icons';
import { SellerDTO } from '@mercurjs/types';

const TALKJS_APP_ID = process.env.NEXT_PUBLIC_TALKJS_APP_ID || '';

export const Chat = ({
  user,
  seller,
  buttonClassNames,
  icon,
  product,
  subject,
  order_id,
  variant = 'tonal',
  buttonSize = 'small'
}: {
  user: HttpTypes.StoreCustomer | null;
  seller: SellerDTO;
  buttonClassNames?: string;
  icon?: boolean;
  product?: HttpTypes.StoreProduct;
  subject?: string;
  order_id?: string;
  variant?: 'tonal' | 'filled';
  buttonSize?: 'small' | 'large';
}) => {
  const { t, locale } = useT();
  const [modal, setModal] = useState(false);

  if (!TALKJS_APP_ID) {
    return null;
  }

  if (!user?.id || !user?.email || !seller?.id || !seller?.email) {
    return null;
  }

  const userName = [user.first_name, user.last_name].filter(Boolean).join(' ') || t('chat.customer');
  const sellerName = seller.name || t('chat.seller');

  return (
    <>
      <Button
        variant={variant}
        onClick={() => setModal(true)}
        className={buttonClassNames}
        size={buttonSize}
      >
        {icon ? <MessageIcon size={20} /> : t('chat.write')}
      </Button>
      {modal && (
        <Modal
          heading={t('chat.title')}
          onClose={() => setModal(false)}
        >
          <div className="px-4">
            <ChatBox
              order_id={order_id}
              product_id={product?.id}
              subject={subject || (product ? localTitle(product as never, locale) : null) || null}
              currentUser={{
                id: user.id,
                name: userName,
                email: user.email,
                photoUrl: '/talkjs-placeholder.jpg',
                role: 'customer'
              }}
              supportUser={{
                id: seller.id,
                name: sellerName,
                email: seller.email,
                photoUrl: seller.logo || '/talkjs-placeholder.jpg',
                role: 'seller'
              }}
            />
          </div>
        </Modal>
      )}
    </>
  );
};
