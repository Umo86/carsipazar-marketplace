import type { Metadata } from 'next';

import { TextPage } from '@/components/sections/TextPage/TextPage';
import { trPages } from '@/content/pages.tr';
import { pageMetadata } from '@/lib/i18n/meta';

export const generateMetadata = ({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> =>
  pageMetadata(params, { title: 'page.cookies', path: '/legal/cookies' });

export default async function Page({ params }: PageProps<'/[locale]/legal/cookies'>) {
  const { locale } = await params;
  if (locale === 'tr') return <TextPage locale={locale} {...trPages.cookies()} />;
  return (
    <TextPage
      locale={locale}
      title="Cookies"
      intro={<p>This site sets three cookies of its own, all needed for it to work. It sets no analytics or advertising cookies. Some pictures and the home page video come from other companies, who may set cookies too (see below).</p>}
      sections={[
        {
          id: 'list',
          title: 'Cookies set by this site',
          body: (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] border-collapse text-left text-[15px]">
                <thead>
                  <tr className="border-b border-line-strong">
                    <th className="py-2 pr-4 font-medium">Name</th>
                    <th className="py-2 pr-4 font-medium">What it is for</th>
                    <th className="py-2 font-medium">Lasts</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-line align-top">
                    <td className="py-2 pr-4">_medusa_jwt</td>
                    <td className="py-2 pr-4">Keeps you signed in. Set when you sign in.</td>
                    <td className="py-2">7 days</td>
                  </tr>
                  <tr className="border-b border-line align-top">
                    <td className="py-2 pr-4">_medusa_cart_id</td>
                    <td className="py-2 pr-4">Remembers your bag. Set when you add something.</td>
                    <td className="py-2">7 days</td>
                  </tr>
                  <tr className="border-b border-line align-top">
                    <td className="py-2 pr-4">_medusa_cache_id</td>
                    <td className="py-2 pr-4">An anonymous identifier that keeps the site&apos;s stored pages working properly.</td>
                    <td className="py-2">24 hours</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )
        },
        {
          id: 'device',
          title: 'Stored on your device, not sent to us',
          body: (
            <p>
              Your browser also keeps a &ldquo;recently viewed&rdquo; list on your device only (local storage, key <code>carsipazar.recentlyViewed</code>).
              It holds the product handle, title and picture of the last few items you opened. It is never sent to us. Clear your
              browser&apos;s site data to remove it.
            </p>
          )
        },
        {
          id: 'third-party',
          title: 'Pictures and video from Pexels',
          body: (
            <p>
              Product photographs and the home page video are currently loaded from Pexels (images.pexels.com and videos.pexels.com). Pexels and
              its network provider Cloudflare therefore receive your IP address and may set their own cookies (<code>__cf_bm</code>,{' '}
              <code>_cfuvid</code>). We do not control those cookies.
            </p>
          )
        },
        {
          id: 'payments',
          title: 'Card payment',
          body: (
            <p>
              Card payment is not switched on yet. When it is, Stripe will process payments and set its own cookies at checkout (
              <code>__stripe_mid</code>, <code>__stripe_sid</code>, <code>m</code>), and this page will be updated.
            </p>
          )
        },
        {
          id: 'control',
          title: 'Your choices',
          body: <p>You can delete cookies in your browser settings. If you do, you will be signed out and your bag will be emptied.</p>
        }
      ]}
    />
  );
}
