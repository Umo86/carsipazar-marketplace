'use client';

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en-GB">
      <body style={{ fontFamily: 'Helvetica Neue, Arial, sans-serif', color: '#111', margin: 0, padding: '64px 24px' }}>
        <div data-testid="global-error" style={{ maxWidth: 560 }}>
          <h1 style={{ fontWeight: 500, fontSize: 32 }}>Something went wrong</h1>
          <p style={{ color: '#5f5f5f', lineHeight: 1.5 }}>The page did not load properly. Try again, or go back to the home page.</p>
          <button
            onClick={() => reset()}
            data-testid="global-error-retry-button"
            style={{ background: '#111', color: '#fff', border: 0, borderRadius: 2, minHeight: 44, padding: '0 24px', fontSize: 15, cursor: 'pointer' }}
          >
            Try again
          </button>{' '}
          <a href="/" style={{ marginLeft: 12, color: '#111' }}>Go to the home page</a>
        </div>
      </body>
    </html>
  );
}
