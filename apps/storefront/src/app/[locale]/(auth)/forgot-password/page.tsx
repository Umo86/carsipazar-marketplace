import { Metadata } from 'next';

import { ForgotPasswordForm } from '@/components/molecules/ForgotPasswordForm/ForgotPasswordForm';

export const metadata: Metadata = {
  title: 'Reset your password',
  robots: { index: false, follow: false }
};

export default function ForgotPasswordPage() {
  return (
    <main className="wrap py-10 md:py-16">
      <ForgotPasswordForm />
    </main>
  );
}
