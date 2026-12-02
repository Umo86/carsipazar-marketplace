import type { Metadata } from 'next';

import { TextPage } from '@/components/sections/TextPage/TextPage';

export const metadata: Metadata = { title: 'Cookies' };

export default async function Page({ params }: PageProps<'/[locale]/legal/cookies'>) {
  const { locale } = await params;
  return (
    <TextPage
      locale={locale}
      title="Cookies"
      intro={<p>This site sets only the cookies it needs to work. It sets no analytics or advertising cookies.</p>}
      sections={[
        {
          id: 'list',
          title: 'The cookies we set',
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
                    <td className="py-2 pr-4">A random identifier that keeps the site&apos;s stored pages working properly.</td>
                    <td className="py-2">24 hours</td>
                  </tr>
                </tbody>
              </table>
            </div>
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
