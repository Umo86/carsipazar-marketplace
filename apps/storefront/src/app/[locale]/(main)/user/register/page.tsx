import { redirect } from 'next/navigation';

// Old address: the account sign-up lives at /register.
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  redirect(`/${locale}/register`);
}
