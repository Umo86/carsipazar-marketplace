import type { Metadata, Viewport } from 'next';

import './globals.css';
import './flow.css';

import { Toaster } from 'sonner';

import { CartDrawer } from '@/components/cells/CartDrawer/CartDrawer';
import { PreviewNotice } from '@/components/flow/PreviewNotice';

import { retrieveCart } from '@/lib/data/cart';
import { SITE_DESCRIPTION, SITE_LANG, SITE_NAME } from '@/lib/site';

import { Providers } from './providers';

export const metadata: Metadata = {
  title: {
    template: `%s | ${SITE_NAME}`,
    default: SITE_NAME
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000')
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#ffffff'
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cartPromise = retrieveCart();

  return (
    <html
      lang={SITE_LANG}
      className=""
    >
      <head>
        {/* Product and editorial pictures come from Pexels' image CDN. */}
        <link
          rel="preconnect"
          href="https://images.pexels.com"
          crossOrigin="anonymous"
        />
      </head>
      <body className="relative bg-paper text-ink antialiased">
        <PreviewNotice />
        <Providers cartPromise={cartPromise}>
          {children}
          <CartDrawer />
        </Providers>
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
