'use client';

import { useEffect, useState } from 'react';

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // No provider exists out here: read the language from the address once the page is in the browser.
  const [tr, setTr] = useState(false);
  useEffect(() => setTr(/^\/tr(\/|$)/i.test(window.location.pathname)), []);
  return (
    <html lang={tr ? 'tr' : 'en-GB'}>
      <body style={{ fontFamily: 'Helvetica Neue, Arial, sans-serif', color: '#111', margin: 0, padding: '64px 24px' }}>
        <div data-testid="global-error" style={{ maxWidth: 560 }}>
          <h1 style={{ fontWeight: 500, fontSize: 32 }}>{tr ? 'Bir şeyler ters gitti' : 'Something went wrong'}</h1>
          <p style={{ color: '#5f5f5f', lineHeight: 1.5 }}>{tr ? 'Sayfa düzgün yüklenmedi. Tekrar deneyin ya da ana sayfaya dönün.' : 'The page did not load properly. Try again, or go back to the home page.'}</p>
          <button
            onClick={() => reset()}
            data-testid="global-error-retry-button"
            style={{ background: '#111', color: '#fff', border: 0, borderRadius: 2, minHeight: 44, padding: '0 24px', fontSize: 15, cursor: 'pointer' }}
          >
            {tr ? 'Tekrar dene' : 'Try again'}
          </button>{' '}
          <a href={tr ? '/tr' : '/'} style={{ marginLeft: 12, color: '#111' }}>{tr ? 'Ana sayfaya git' : 'Go to the home page'}</a>
        </div>
      </body>
    </html>
  );
}
