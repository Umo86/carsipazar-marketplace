import { notFound } from 'next/navigation';

// Collections are not used on this site; the route stays only so old links get a real 404.
export default function CollectionPage() {
  notFound();
}
