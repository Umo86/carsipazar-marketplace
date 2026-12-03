import { Suspense } from 'react';

import type { Metadata } from 'next';

import { ProfilePasswordForm } from '@/components/molecules/ProfilePasswordForm/ProfilePasswordForm';
import { RouteFallback } from '@/components/molecules/RouteFallback/RouteFallback';
import { getMessages } from '@/lib/i18n/server';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: getMessages(locale).t('auth.setNew'), robots: { index: false, follow: false } };
}

export default function ResetPasswordPage(props: { searchParams: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<RouteFallback />}>
      <ResetPasswordPageContent {...props} />
    </Suspense>
  );
}

async function ResetPasswordPageContent({ searchParams }: { searchParams: Promise<{ token: string }> }) {
  const { token } = await searchParams;
  return (
    <main className="wrap py-10 md:py-16">
      <ProfilePasswordForm token={token} />
    </main>
  );
}
