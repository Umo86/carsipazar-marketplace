// Turkish wording for the home page. Pictures, links and layout come from ./home.ts;
// only text is overridden here, and the HomeContent type keeps both files in step.
import { home, type HomeContent } from './home';

export const homeTr: HomeContent = {
  meta: {
    title: 'CarsiPazar | Giyim, ev, güzellik ve takı',
    description: 'Bağımsız mağazalardan giyim, ev, güzellik ve takı, tek bir sepette.'
  },
  hero: {
    ...home.hero,
    headline: 'Koca çarşı tek sepette',
    line: 'Bağımsız mağazalardan giyim, ev, güzellik ve takı.',
    cta: { ...home.hero.cta, label: 'Alışverişe başlayın' },
    poster: { ...home.hero.poster, alt: 'Beyaz bir binanın önünde, atkılı ve katmanlı kışlık kıyafetler giymiş, gri paltolu ve yeşil etekli iki kadın' }
  },
  promos: [
    {
      ...home.promos[0],
      heading: 'Evinizi sıcacık yapın',
      cta: { ...home.promos[0].cta, label: 'Ev ürünlerine göz atın' },
      photo: { ...home.promos[0].photo, alt: 'Koltuğu, kitaplığı ve yanan bir mumu olan sıcak, ahşap bir kulübe oturma odası' }
    },
    {
      ...home.promos[1],
      heading: 'Herkese hediye',
      cta: { ...home.promos[1].cta, label: 'Hediyelere göz atın' },
      photo: { ...home.promos[1].photo, alt: 'Kırmızı simlerle süslü bir ağacın altında yeşil ve altın rengi kâğıtlara sarılı hediyeler' }
    }
  ],
  departments: {
    heading: 'Departmana göre alışveriş',
    shopsTile: {
      ...home.departments.shopsTile,
      label: 'Mağazalar',
      photo: { ...home.departments.shopsTile.photo, alt: 'Puantiyeli bir üst ve başka giysiler asılı duran askılıkta ahşap askılar' }
    }
  },
  newIn: { heading: 'Yeni gelenler', viewAll: { ...home.newIn.viewAll, label: 'Tümünü gör' } },
  editorial: {
    ...home.editorial,
    heading: 'Yıllarca saklayacağınız takılar',
    line: 'Bağımsız kuyumculardan yüzükler, kolyeler ve saatler.',
    cta: { ...home.editorial.cta, label: 'Takılara göz atın' },
    photo: { ...home.editorial.photo, alt: 'Koyu arka planda ışık lekeleri önünde altın yüzükler' }
  },
  departmentCarousels: [
    { ...home.departmentCarousels[0], heading: 'Ev', viewAll: { ...home.departmentCarousels[0].viewAll, label: 'Tüm ev ürünlerini gör' } },
    { ...home.departmentCarousels[1], heading: 'Kadın', viewAll: { ...home.departmentCarousels[1].viewAll, label: 'Tüm kadın ürünlerini gör' } }
  ],
  shops: { heading: 'CarsiPazar’daki mağazalar', viewAll: { ...home.shops.viewAll, label: 'Tüm mağazaları gör' } },
  recentlyViewed: { heading: 'Son baktıklarınız' }
};

export const homeFor = (locale: string): HomeContent => (locale === 'tr' ? homeTr : home);
