import { Cart } from '@/components/sections/Cart/Cart';
import { Metadata } from 'next';
import { Suspense } from 'react';

export const metadata: Metadata = {
  title: 'Your bag',
  description: 'Your bag',
  robots: { index: false, follow: false },
};

export default function CartPage({}) {
  return (
    <main className='wrap grid grid-cols-12 py-6 md:py-10'>
      <h1 className='col-span-12 heading-lg mb-6' data-testid='cart-title'>Your bag</h1>
      <Suspense fallback={<>Loading...</>}>
        <Cart />
      </Suspense>
    </main>
  );
}
