import type { Metadata, Viewport } from 'next';
import { redirect } from 'next/navigation';

import '../globals.css';
import '../flow.css';

import { Toaster } from 'sonner';

import { CartDrawer } from '@/components/cells/CartDrawer/CartDrawer';
import { PreviewNotice } from '@/components/flow/PreviewNotice';
import { LocaleProvider } from '@/components/providers/Locale/LocaleProvider';

import { retrieveCart } from '@/lib/data/cart';
import { DEFAULT_LOCALE, LOCALE_CODES, htmlLangOf, isSiteLocale } from '@/lib/i18n/locale';
import { dictFor, getMessages } from '@/lib/i18n/server';
import { SITE_NAME } from '@/lib/site';

import { Providers } from '../providers';

export async function generateStaticParams() {
  return LOCALE_CODES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const { t } = getMessages(isSiteLocale(locale) ? locale : DEFAULT_LOCALE);
  return {
    title: {
      template: `%s | ${SITE_NAME}`,
      default: SITE_NAME
    },
    description: t('site.description'),
    applicationName: SITE_NAME,
    metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000')
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#ffffff'
};

export default async function LocaleLayout({
  children,
  params
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;

  // /de, /xx ... are not site locales: send them to the front door, which goes to /gb.
  if (!isSiteLocale(locale)) {
    redirect('/');
  }

  const cartPromise = retrieveCart();

  return (
    <html lang={htmlLangOf(locale)} className="">
      <head>
        {/* Product and editorial pictures come from Pexels' image CDN. */}
        <link rel="preconnect" href="https://images.pexels.com" crossOrigin="anonymous" />
      </head>
      <body className="relative bg-paper text-ink antialiased">
        <LocaleProvider locale={locale} messages={dictFor(locale)}>
          <PreviewNotice locale={locale} />
          <Providers cartPromise={cartPromise}>
            {children}
            <CartDrawer />
          </Providers>
          <Toaster position="top-center" />
        </LocaleProvider>
      </body>
    </html>
  );
}
