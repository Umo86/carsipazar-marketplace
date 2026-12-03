import type { Metadata } from 'next';

import { AccountShell } from '@/components/flow/AccountShell';
import { ReturnsUnavailable } from '@/components/flow/ReturnsUnavailable';

import { pageMetadata } from '@/lib/i18n/meta';

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return pageMetadata(params, { title: 'account.returns', path: '/user/orders', noindex: true });
}


export default async function RequestSuccessPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return (
    <AccountShell>
      <ReturnsUnavailable locale={locale} />
    </AccountShell>
  );
}
