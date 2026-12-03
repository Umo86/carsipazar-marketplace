'use client';

import { useSyncExternalStore } from 'react';

import { en } from '@/lib/i18n/messages/en';
import { tr } from '@/lib/i18n/messages/tr';
import { SITE_NAME } from '@/lib/site';

// No provider exists out here (this replaces the whole page, root layout included), so the language is read from
// the address in the browser. The server-rendered first paint is English; the browser switches before it hydrates.
const subscribe = () => () => {};
const isTurkish = () => /^\/tr(\/|$)/i.test(window.location.pathname);

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const tr_ = useSyncExternalStore(subscribe, isTurkish, () => false);
  const d = tr_ ? tr : en;
  return (
    <html lang={tr_ ? 'tr' : 'en-GB'}>
      <head>
        <title>{`${d['error.title']} | ${SITE_NAME}`}</title>
      </head>
      <body style={{ fontFamily: 'Helvetica Neue, Arial, sans-serif', color: '#111', margin: 0, padding: '64px 24px' }}>
        <div data-testid="global-error" style={{ maxWidth: 560 }}>
          <h1 style={{ fontWeight: 500, fontSize: 32 }}>{d['error.title']}</h1>
          <p style={{ color: '#5f5f5f', lineHeight: 1.5 }}>{d['error.text']}</p>
          <button
            onClick={() => reset()}
            data-testid="global-error-retry-button"
            style={{ background: '#111', color: '#fff', border: 0, borderRadius: 2, minHeight: 44, padding: '0 24px', fontSize: 15, cursor: 'pointer' }}
          >
            {d['error.retry']}
          </button>{' '}
          <a href={tr_ ? '/tr' : '/'} style={{ marginLeft: 12, color: '#111' }}>{d['notFound.home']}</a>
        </div>
      </body>
    </html>
  );
}
