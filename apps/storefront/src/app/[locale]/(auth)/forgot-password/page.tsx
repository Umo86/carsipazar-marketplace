import { Metadata } from 'next';

import { ForgotPasswordForm } from '@/components/molecules/ForgotPasswordForm/ForgotPasswordForm';
import { buildHreflangAlternates } from '@/lib/helpers/hreflang';
import { getBaseUrl } from '@/lib/helpers/base-url';
import { getMessages } from '@/lib/i18n/server';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return {
    title: getMessages(locale).t('auth.resetTitle'),
    robots: { index: false, follow: false },
    alternates: buildHreflangAlternates({ baseUrl: getBaseUrl(), path: '/forgot-password', locale })
  };
}

export default function ForgotPasswordPage() {
  return (
    <main className="wrap py-10 md:py-16">
      <ForgotPasswordForm />
    </main>
  );
}
