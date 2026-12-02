import { Suspense } from 'react';

import type { Metadata } from 'next';

import { ProfilePasswordForm } from '@/components/molecules/ProfilePasswordForm/ProfilePasswordForm';
import { RouteFallback } from '@/components/molecules/RouteFallback/RouteFallback';

export const metadata: Metadata = {
  title: 'Set a new password',
  robots: { index: false, follow: false }
};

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
