// Turkish text of the help, contact and legal pages. The English text stays in each page's own file.
// Every page returns the props of <TextPage>; the pages call these when the locale is "tr".
import type { ComponentProps } from 'react';

import Link from 'next/link';

import { Biz, type TextPage } from '@/components/sections/TextPage/TextPage';
import { VENDOR_URL } from '@/lib/site';

type Props = Omit<ComponentProps<typeof TextPage>, 'locale'>;
const HELP = { label: 'Yardım merkezi', path: '/help' };

export const trPages = {
  help: (locale: string): Props => {
    const l = (p: string) => `/${locale}${p}`;
    return {
      title: 'Yardım merkezi',
      intro: <p>Sık sorulan sorulara kısa yanıtlar. Her bölümde ayrıntılı sayfanın bağlantısı var.</p>,
      sections: [
        {
          id: 'buying',
          title: 'Alışveriş',
          body: (
            <>
              <p>CarsiPazar bir pazaryeridir. Her ürünü bağımsız bir mağaza satar ve gönderir; siz ise tek bir sepet doldurur ve bir kez ödersiniz.</p>
              <p><Link href={l('/help/how-it-works')}>CarsiPazar nasıl çalışır?</Link></p>
            </>
          )
        },
        {
          id: 'delivery',
          title: 'Teslimat',
          body: (
            <>
              <p>Her mağaza kendi ürünlerini gönderir. Ödeme sırasında sepetinizdeki her mağaza için bir teslimat seçeneği seçersiniz; ücret, ödeme yapmadan önce gösterilir.</p>
              <p><Link href={l('/help/delivery')}>Teslimat</Link></p>
            </>
          )
        },
        {
          id: 'returns',
          title: 'İade',
          body: (
            <>
              <p>Çevrimiçi siparişlerin çoğunda, teslim aldıktan sonraki 14 gün içinde cayma hakkınız vardır. Kusurlu ürünler için ayrı haklarınız vardır.</p>
              <p><Link href={l('/help/returns')}>İade ve geri ödeme</Link></p>
            </>
          )
        },
        {
          id: 'shops',
          title: 'Mağazalar',
          body: (
            <>
              <p>Burada satış yapan bağımsız mağazalara göz atın ve her birinin sattığı her şeyi görün.</p>
              <p><Link href={l('/sellers')}>Tüm mağazalar</Link></p>
            </>
          )
        },
        {
          id: 'selling',
          title: 'Satış',
          body: (
            <>
              <p>Mağazalar ürünlerini, fiyatlarını ve siparişlerini ayrı bir satıcı alanından yönetir.</p>
              <p><a href={VENDOR_URL}>CarsiPazar&apos;da satış yapın</a></p>
            </>
          )
        },
        {
          id: 'account',
          title: 'Hesap',
          body: (
            <>
              <p>Hesabınızla siparişlerinizi görebilir ve adreslerinizi kaydedebilirsiniz. Şifrenizi unutursanız giriş sayfasındaki bağlantıyı kullanın.</p>
              <p><Link href={l('/login')}>Giriş yapın</Link>, <Link href={l('/register')}>hesap oluşturun</Link> ya da <Link href={l('/contact')}>bize ulaşın</Link>.</p>
              <p>
                <Link href={l('/legal/terms')}>Kullanım koşulları</Link>, <Link href={l('/legal/privacy')}>gizlilik</Link> ve <Link href={l('/legal/cookies')}>çerezler</Link>.
              </p>
            </>
          )
        }
      ]
    };
  },

  delivery: (locale: string): Props => ({
    crumb: HELP,
    title: 'Teslimat',
    intro: <p>Her bağımsız mağaza kendi ürünlerini gönderir; bu yüzden teslimat seçenekleri ve ücretleri mağazaya göre değişir.</p>,
    sections: [
      {
        id: 'options',
        title: 'Teslimat seçimi',
        body: (
          <p>
            Ödeme sırasında adresinizi girdikten sonra, sepetinizdeki her mağazanın sunduğu teslimat seçeneklerini ücretleriyle birlikte görürsünüz.
            Her mağaza için bir seçenek seçersiniz ve siparişi vermeden önce toplam tutarı görürsünüz.
          </p>
        )
      },
      {
        id: 'separate',
        title: 'Farklı mağazalardan gelen ürünler',
        body: <p>Farklı mağazalardan gelen ürünler ayrı ayrı gönderilir; bu yüzden birlikte ulaşmayabilirler.</p>
      },
      {
        id: 'problems',
        title: 'Teslimatla ilgili sorunlar',
        body: (
          <p>
            Hesabınızdan siparişinize bakın ya da <Link href={`/${locale}/contact`}>bize ulaşın</Link>. Hasarlı veya kusurlu gelen ürünler için{' '}
            <Link href={`/${locale}/help/returns`}>İade ve geri ödeme</Link> sayfasını okuyun.
          </p>
        )
      }
    ]
  }),

  howItWorks: (locale: string): Props => ({
    crumb: HELP,
    title: 'CarsiPazar nasıl çalışır?',
    intro: <p>CarsiPazar bir pazaryeridir: göz atmak için tek bir yer, tek bir sepet ve tek bir ödeme; ürünler ise birçok bağımsız mağazadan gelir.</p>,
    sections: [
      {
        id: 'shops',
        title: 'Bağımsız mağazalar',
        body: (
          <p>
            Her ürünü, CarsiPazar değil, ürün sayfasında adı yazan mağaza satar ve gönderir. Her ürün sayfasında satıcı mağaza yazar;
            mağazanın sayfasını <Link href={`/${locale}/sellers`}>mağaza listesinden</Link> açabilirsiniz.
          </p>
        )
      },
      {
        id: 'bag',
        title: 'Tek sepet, tek ödeme',
        body: (
          <p>
            Farklı mağazalardan ürünleri aynı sepete koyabilir ve tek seferde ödeme yapabilirsiniz. Ödeme sırasında her mağaza için bir teslimat
            seçeneği seçersiniz. Her mağaza kendi ürünlerini gönderdiği için ürünler ayrı ayrı ulaşabilir.
          </p>
        )
      },
      {
        id: 'contact',
        title: 'Kime ulaşmalısınız?',
        body: (
          <p>
            Hesabınız veya site gibi CarsiPazar&apos;ın kendisiyle ilgili sorular için <Link href={`/${locale}/contact`}>Bize ulaşın</Link> sayfasını kullanın.
            Belirli bir siparişle ilgili sorular için hesabınızdaki o siparişten başlayın.
          </p>
        )
      }
    ]
  }),

  returns: (locale: string): Props => ({
    crumb: HELP,
    title: 'İade ve geri ödeme',
    intro: <p>Çevrimiçi alışverişteki haklarınız ve iade sürecini nasıl başlatacağınız. Bu sayfa yasayı özetler; yasanın yerini tutmaz.</p>,
    sections: [
      {
        id: 'cancel',
        title: 'Cayma hakkınız',
        body: (
          <>
            <p>
              Bir mağazadan çevrimiçi alışveriş yaptığınızda, ürünleri teslim aldıktan sonraki 14 gün içinde genellikle gerekçe göstermeden cayma
              hakkınızı kullanabilir, yani siparişi iptal edip ürünleri iade edebilirsiniz. Ardından ürünleri geri göndermek için 14 gün daha süreniz olur ve mağaza size geri ödeme yapmak zorundadır.
            </p>
            <p>Bu hakkın olağan istisnaları şunlardır:</p>
            <ul>
              <li>size özel üretilen veya açıkça kişiselleştirilen ürünler;</li>
              <li>çabuk bozulabilen veya son kullanma tarihi kısa olan ürünler;</li>
              <li>ambalajı mühürlü olup sağlık veya hijyen nedeniyle açıldıktan sonra iadeye uygun olmayan ürünler;</li>
              <li>mührü açılmış ses, görüntü veya yazılım kayıtları.</li>
            </ul>
          </>
        )
      },
      {
        id: 'faulty',
        title: 'Kusurlu ürünler',
        body: (
          <p>
            Ürünler yeterli kalitede (satisfactory quality), amacına uygun (fit for purpose) ve tanımlandığı gibi (as described) olmalıdır. Bir ürün
            kusurluysa, teslim aldıktan sonraki 30 gün içinde ürünü reddedip paranızın tamamını geri isteyebilirsiniz. Bu sürenin ardından genel
            olarak onarım veya değişim hakkınız vardır.
          </p>
        )
      },
      {
        id: 'start',
        title: 'İade nasıl başlatılır?',
        body: (
          <>
            <p>
              Hesabınızdan siparişi açın. Sipariş teslim edildi olarak göründüğünde, sipariş sayfasında iade talebi oluşturma seçeneği görünür.
              Ürünleri seçin ve adımları izleyin.
            </p>
            <p>
              Bunu yapamıyorsanız ya da önce bir sorunuz varsa, sipariş numaranızı belirterek <Link href={`/${locale}/contact`}>bize ulaşın</Link>.
            </p>
          </>
        )
      },
      {
        id: 'shops',
        title: 'İadeyi kim işleme alır?',
        body: <p>Her ürün bağımsız bir mağaza tarafından satıldığı için iadeyi kabul eden ve size geri ödeme yapan, ürünü satan mağazadır.</p>
      }
    ]
  }),

  contact: (locale: string): Props => ({
    title: 'Bize ulaşın',
    intro: <p>Hesabınız, site veya bir siparişle ilgili sorular için.</p>,
    sections: [
      {
        id: 'us',
        title: 'CarsiPazar',
        body: (
          <>
            <p>Bize e-posta gönderin. Sorunuz bir siparişle ilgiliyse sipariş numaranızı ekleyin.</p>
            <ul>
              <li>Müşteri desteği: <a href="mailto:hello@carsipazar.co.uk"><Biz field="contactEmail" locale={locale} /></a></li>
              <li>Satıcı desteği (CarsiPazar'daki mağazalar için): <a href="mailto:partners@carsipazar.co.uk"><Biz field="sellerEmail" locale={locale} /></a></li>
              <li>İşletme: <Biz field="legalName" locale={locale} /></li>
              <li>Adres: <Biz field="registeredAddress" locale={locale} /></li>
              <li>Şirket numarası: <Biz field="companyNumber" locale={locale} /></li>
            </ul>
          </>
        )
      },
      {
        id: 'order',
        title: 'Siparişinizle ilgili',
        body: (
          <p>
            Lütfen sipariş numaranızı belirtin. Giriş yaptıktan sonra numarayı <Link href={`/${locale}/user/orders`}>siparişlerinizde</Link> bulabilirsiniz.
            İadeler için önce <Link href={`/${locale}/help/returns`}>İade ve geri ödeme</Link> sayfasını okuyun.
          </p>
        )
      }
    ]
  }),

  terms: (locale: string): Props => ({
    title: 'Kullanım koşulları',
    intro: <p>Bu siteyi kullanma ve site üzerinden alışveriş yapma koşulları.</p>,
    sections: [
      {
        id: 'who',
        title: 'Biz kimiz?',
        body: (
          <p>
            Bu siteyi, kayıtlı adresi <Biz field="registeredAddress" locale={locale} /> ve şirket numarası{' '}
            <Biz field="companyNumber" locale={locale} /> olan <Biz field="legalName" locale={locale} /> işletir. İletişim:{' '}
            <Biz field="contactEmail" locale={locale} />.
          </p>
        )
      },
      {
        id: 'marketplace',
        title: 'Bağımsız mağazaların pazaryeri',
        body: (
          <p>
            Ürünleri bağımsız mağazalar satar ve gönderir. Sipariş verdiğinizde, ürünü satın alma sözleşmesi sizinle ürünü satan mağaza arasında
            kurulur. Site, ürünlere göz atmanızı, tek bir sepet doldurmanızı ve tek seferde ödeme yapmanızı sağlar.
          </p>
        )
      },
      {
        id: 'prices',
        title: 'Fiyatlar ve siparişler',
        body: <p>Fiyatlar İngiliz sterlini (£) cinsinden gösterilir. Her mağazanın fiyatı ve teslimat ücreti, siparişi vermeden önce ödeme sırasında gösterilir.</p>
      },
      {
        id: 'cancel',
        title: 'İptal ve iade',
        body: <p>Siparişi iptal etme (cayma) ve kusurlu ürünleri iade etme konusundaki yasal haklarınız İade ve geri ödeme sayfasında açıklanmıştır. Bu koşulların hiçbir hükmü bu hakları sınırlamaz.</p>
      },
      {
        id: 'account',
        title: 'Hesabınız',
        body: <p>Giriş bilgilerinizi kimseyle paylaşmayın ve doğru bilgi verin. Hesabınızı başkasının kullandığını düşünüyorsanız bize bildirin.</p>
      }
    ]
  }),

  privacy: (locale: string): Props => ({
    title: 'Gizlilik',
    intro: <p>Bu sitenin sizinle ilgili neleri sakladığı, neden sakladığı ve haklarınızın neler olduğu.</p>,
    sections: [
      {
        id: 'who',
        title: 'Veri sorumlusu kim?',
        body: (
          <p>
            <Biz field="legalName" locale={locale} />, <Biz field="registeredAddress" locale={locale} />. İletişim: <Biz field="contactEmail" locale={locale} />.
          </p>
        )
      },
      {
        id: 'stored',
        title: 'Neleri saklıyoruz?',
        body: (
          <ul>
            <li>Hesap: adınız, e-posta adresiniz ve korumalı biçimde saklanan şifreniz.</li>
            <li>Eklediğiniz veya ödeme sırasında kullandığınız adresler.</li>
            <li>Alışveriş yaparken sepetiniz.</li>
            <li>Siparişler: mağazaların ürünleri gönderebilmesi ve sizin hesabınızda görebilmeniz için ürünler, fiyatlar, adresler ve teslimat seçimleri.</li>
          </ul>
        )
      },
      {
        id: 'sharing',
        title: 'Kimler görür?',
        body: (
          <>
            <p>
              Bir ürünü satan mağaza, ürünü size göndermek için gereken bilgileri, örneğin adınızı, teslimat adresinizi ve sipariş ayrıntılarını alır.
              Site, Birleşik Krallık&apos;ta kiralanmış bir sunucuda (Hostinger) çalışır.
            </p>
            <p>
              Ürün fotoğrafları ve ana sayfa videosu şu anda Pexels&apos;ten (images.pexels.com, videos.pexels.com) yüklenmektedir. Bu nedenle Pexels ve
              ağ sağlayıcısı Cloudflare IP adresinizi alır ve kendi çerezlerini yerleştirebilir.
            </p>
            <p>
              Kartla ödeme henüz açık değil. Açıldığında ödemeleri Stripe işleyecek ve ödeme sırasında kendi çerezlerini yerleştirecek; bu sayfa da
              güncellenecek.
            </p>
          </>
        )
      },
      {
        id: 'device',
        title: 'Cihazınızda tutulanlar',
        body: (
          <p>
            Tarayıcınız yalnızca cihazınızda bir &ldquo;son baktıklarınız&rdquo; listesi tutar (yerel depolama, anahtar: <code>carsipazar.recentlyViewed</code>). Bu liste
            bize hiçbir zaman gönderilmez.
          </p>
        )
      },
      {
        id: 'rights',
        title: 'Haklarınız',
        body: (
          <p>
            Kişisel verilerinizi görmeyi, düzeltilmesini veya silinmesini, kullanımına itiraz etmeyi ya da kullanımının kısıtlanmasını talep
            edebilirsiniz. Bunun için yukarıdaki bilgilerle bize ulaşın. Ayrıca Birleşik Krallık&apos;ın veri koruma kurumu Bilgi Komiserliği
            Ofisi&apos;ne (Information Commissioner&apos;s Office, ICO) şikâyette bulunabilirsiniz.
          </p>
        )
      },
      {
        id: 'cookies',
        title: 'Çerezler',
        body: (
          <p>
            Bu site <code>_medusa_cache_id</code> (anonim bir önbellek kimliği), <code>_medusa_cart_id</code> (sepetiniz, 7 gün) ve{' '}
            <code>_medusa_jwt</code> (oturumunuzu açık tutar, 7 gün) çerezlerini yerleştirir. Tam liste için <Link href={`/${locale}/legal/cookies`}>Çerezler</Link> sayfasına bakın.
          </p>
        )
      }
    ]
  }),

  cookies: (): Props => ({
    title: 'Çerezler',
    intro: (
      <p>
        Bu site, çalışması için gerekli olan, kendisine ait üç çerez kullanır. Analiz veya reklam çerezi kullanmaz. Bazı fotoğraflar ve ana sayfa
        videosu başka şirketlerden gelir; bu şirketler de çerez yerleştirebilir (aşağıya bakın).
      </p>
    ),
    sections: [
      {
        id: 'list',
        title: 'Bu sitenin yerleştirdiği çerezler',
        body: (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-left text-[15px]">
              <thead>
                <tr className="border-b border-line-strong">
                  <th className="py-2 pr-4 font-medium">Çerez adı</th>
                  <th className="py-2 pr-4 font-medium">Ne işe yarar?</th>
                  <th className="py-2 font-medium">Süre</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-line align-top">
                  <td className="py-2 pr-4">_medusa_jwt</td>
                  <td className="py-2 pr-4">Oturumunuzu açık tutar. Giriş yaptığınızda yerleştirilir.</td>
                  <td className="py-2">7 gün</td>
                </tr>
                <tr className="border-b border-line align-top">
                  <td className="py-2 pr-4">_medusa_cart_id</td>
                  <td className="py-2 pr-4">Sepetinizi hatırlar. Bir şey eklediğinizde yerleştirilir.</td>
                  <td className="py-2">7 gün</td>
                </tr>
                <tr className="border-b border-line align-top">
                  <td className="py-2 pr-4">_medusa_cache_id</td>
                  <td className="py-2 pr-4">Önbelleğe alınmış sayfaların düzgün çalışmasını sağlayan anonim bir kimlik.</td>
                  <td className="py-2">24 saat</td>
                </tr>
              </tbody>
            </table>
          </div>
        )
      },
      {
        id: 'device',
        title: 'Cihazınızda saklanır, bize gönderilmez',
        body: (
          <p>
            Tarayıcınız ayrıca yalnızca cihazınızda bir &ldquo;son baktıklarınız&rdquo; listesi tutar (yerel depolama, anahtar: <code>carsipazar.recentlyViewed</code>).
            Bu listede açtığınız son birkaç ürünün adresi, adı ve fotoğrafı bulunur. Bize hiçbir zaman gönderilmez. Kaldırmak için tarayıcınızın site
            verilerini temizleyin.
          </p>
        )
      },
      {
        id: 'third-party',
        title: 'Pexels\'ten gelen fotoğraf ve video',
        body: (
          <p>
            Ürün fotoğrafları ve ana sayfa videosu şu anda Pexels&apos;ten (images.pexels.com ve videos.pexels.com) yüklenmektedir. Bu nedenle Pexels ve ağ
            sağlayıcısı Cloudflare IP adresinizi alır ve kendi çerezlerini (<code>__cf_bm</code>, <code>_cfuvid</code>) yerleştirebilir. Bu çerezler üzerinde kontrolümüz yoktur.
          </p>
        )
      },
      {
        id: 'payments',
        title: 'Kartla ödeme',
        body: (
          <p>
            Kartla ödeme henüz açık değil. Açıldığında ödemeleri Stripe işleyecek ve ödeme sırasında kendi çerezlerini yerleştirecek (
            <code>__stripe_mid</code>, <code>__stripe_sid</code>, <code>m</code>); bu sayfa da güncellenecek.
          </p>
        )
      },
      {
        id: 'control',
        title: 'Seçimleriniz',
        body: <p>Çerezleri tarayıcı ayarlarınızdan silebilirsiniz. Silerseniz oturumunuz kapanır ve sepetiniz boşalır.</p>
      }
    ]
  })
};
