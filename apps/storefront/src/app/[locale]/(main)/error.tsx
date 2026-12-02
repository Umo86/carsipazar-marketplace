'use client';

import Link from 'next/link';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="wrap py-16 md:py-24" data-testid="error-page">
      <h1 className="display-sm">Something went wrong</h1>
      <p className="mt-3 max-w-xl text-[17px] leading-7 text-soft">This page did not load properly. Try again, or go back to the start.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={() => reset()} className="btn btn-primary" data-testid="error-retry">
          Try again
        </button>
        <Link href="/" className="btn btn-secondary">
          Go to the home page
        </Link>
        <Link href="/categories" className="btn btn-secondary">
          All products
        </Link>
      </div>
    </main>
  );
}
