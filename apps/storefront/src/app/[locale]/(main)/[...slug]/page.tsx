import { notFound } from 'next/navigation';

// Any address no other page claims: show the 404 inside the normal header and footer.
export default function UnknownPage() {
  notFound();
}
