// All wording, links and pictures for the home page live here.
// Edit this file to change the home page; no component needs touching.
// `href` values are site paths without the region prefix (the page adds "/gb" etc.).
// Pictures are plain Pexels URLs; the image loader asks Pexels for the right width.
// `department` values are category handles from the live category tree.

export type Cta = { label: string; href: string };
export type Photo = { src: string; alt: string; position?: string };

export type PromoBanner = {
  heading: string;
  cta: Cta;
  photo: Photo;
};

export type HomeContent = {
  meta: { title: string; description: string };
  hero: {
    headline: string;
    line: string;
    cta: Cta;
    /** Direct file on Pexels' video CDN. Only loaded on screens 768px wide or more. */
    videoSrc: string;
    poster: Photo;
  };
  promos: [PromoBanner, PromoBanner];
  departments: { heading: string; shopsTile: { label: string; href: string; photo: Photo } };
  newIn: { heading: string; viewAll: Cta };
  editorial: PromoBanner & { line: string };
  departmentCarousels: { heading: string; department: string; viewAll: Cta }[];
  shops: { heading: string; viewAll: Cta };
  recentlyViewed: { heading: string };
};

export const home: HomeContent = {
  meta: {
    title: 'CarsiPazar | Clothing, home, beauty and jewellery',
    description: 'Clothing, home, beauty and jewellery from independent shops, in one basket.'
  },

  hero: {
    headline: 'The whole bazaar, one basket',
    line: 'Clothing, home, beauty and jewellery from independent shops.',
    cta: { label: 'Start shopping', href: '/categories' },
    videoSrc: 'https://videos.pexels.com/video-files/7237243/7237243-uhd_2732_1440_25fps.mp4',
    poster: {
      src: 'https://images.pexels.com/photos/35114786/pexels-photo-35114786.jpeg',
      alt: 'Two women in layered winter outfits with scarves, grey coat and green skirt, outside a white building',
      position: '60% 30%'
    }
  },

  promos: [
    {
      heading: 'Make home feel cosy',
      cta: { label: 'Shop home', href: '/categories/home' },
      photo: { src: 'https://images.pexels.com/photos/39720697/pexels-photo-39720697.jpeg', alt: 'Cosy wooden cabin living room with sofa, bookshelves and a lit candle' }
    },
    {
      heading: 'Gifts for everyone',
      cta: { label: 'Shop gifts', href: '/categories/gifts' },
      photo: { src: 'https://images.pexels.com/photos/30630324/pexels-photo-30630324.jpeg', alt: 'Wrapped gifts in green and gold paper under a decorated tree with red tinsel' }
    }
  ],

  departments: {
    heading: 'Shop by department',
    shopsTile: {
      label: 'Shops',
      href: '/sellers',
      photo: { src: 'https://images.pexels.com/photos/9850405/pexels-photo-9850405.jpeg', alt: 'Wooden clothes hangers on a rail holding a polka-dot top and other garments' }
    }
  },

  newIn: { heading: 'New in', viewAll: { label: 'View all', href: '/categories' } },

  editorial: {
    heading: 'Jewellery to keep',
    line: 'Rings, necklaces and watches from independent jewellers.',
    cta: { label: 'Shop jewellery', href: '/categories/jewellery' },
    photo: { src: 'https://images.pexels.com/photos/13340660/pexels-photo-13340660.jpeg', alt: 'Gold rings with bokeh lights on a dark background', position: '50% 55%' }
  },

  departmentCarousels: [
    { heading: 'Home', department: 'home', viewAll: { label: 'View all home', href: '/categories/home' } },
    { heading: 'Women', department: 'women', viewAll: { label: 'View all women', href: '/categories/women' } }
  ],

  shops: { heading: 'Shops on CarsiPazar', viewAll: { label: 'See all shops', href: '/sellers' } },

  recentlyViewed: { heading: 'Recently viewed' }
};
