// Custom next/image loader: there is no server-side image optimisation.
// Pexels pictures are requested straight from Pexels' CDN, which resizes them
// (the database stores plain URLs without a query string). Every other URL
// (local files, shop uploads, other hosts) is used exactly as stored.
const PEXELS_HOST = 'images.pexels.com';

export default function imageLoader({
  src,
  width
}: {
  src: string;
  width: number;
  quality?: number;
}): string {
  if (src.startsWith('https://' + PEXELS_HOST + '/')) {
    const base = src.split('?')[0];
    return `${base}?auto=compress&cs=tinysrgb&w=${width}&dpr=1`;
  }
  return src;
}
