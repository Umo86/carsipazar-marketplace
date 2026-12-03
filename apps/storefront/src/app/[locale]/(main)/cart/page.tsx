import { Cart } from '@/components/sections/Cart/Cart';
import { buildHreflangAlternates } from '@/lib/helpers/hreflang';
import { getBaseUrl } from '@/lib/helpers/base-url';
import { getMessages } from '@/lib/i18n/server';
import { Metadata } from 'next';
import { Suspense } from 'react';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const { t } = getMessages(locale);
  return {
    title: t('bag.yourBag'),
    description: t('bag.yourBag'),
    robots: { index: false, follow: false },
    alternates: buildHreflangAlternates({ baseUrl: getBaseUrl(), path: '/cart', locale })
  };
}

export default async function CartPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const { t } = getMessages(locale);
  return (
    <main className='wrap grid grid-cols-12 py-8 md:py-12'>
      <h1 className='col-span-12 heading-lg mb-6' data-testid='cart-title'>{t('bag.yourBag')}</h1>
      <Suspense fallback={<p className="col-span-12 text-soft" role="status">{t('bag.loading')}</p>}>
        <Cart />
      </Suspense>
    </main>
  );
}
