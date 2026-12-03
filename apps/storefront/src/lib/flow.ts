// Settings and small validators shared by the buying and account side.
// NEXT_PUBLIC_* values are read at build time on the client and at run time on the server.

export const PREVIEW_MODE = process.env.NEXT_PUBLIC_PREVIEW_MODE === 'true';
export const EMAIL_ENABLED = process.env.NEXT_PUBLIC_EMAIL_ENABLED === 'true';
export const CHAT_APP_ID = process.env.NEXT_PUBLIC_TALKJS_APP_ID || '';
export const CHAT_ENABLED = Boolean(CHAT_APP_ID);

/**
 * Accepts only same-site paths: one leading "/", no scheme, no host, no backslash,
 * no tab or line break, also after decoding. Returns null when the value is not safe.
 */
export function safeNextPath(value: unknown): string | null {
  if (typeof value !== 'string' || !value) return null;
  const variants = [value];
  try {
    let current = value;
    for (let i = 0; i < 3; i++) {
      const decoded = decodeURIComponent(current);
      if (decoded === current) break;
      variants.push(decoded);
      current = decoded;
    }
  } catch {
    return null;
  }
  for (const v of variants) {
    if (!v.startsWith('/')) return null;
    if (v.startsWith('//')) return null;
    if (/[\\\t\r\n\0]/.test(v)) return null;
    if (/^\/+[a-z][a-z0-9+.-]*:/i.test(v)) return null;
  }
  return value;
}

const UK_POSTCODE = /^(GIR ?0AA|[A-PR-UWYZ]([0-9]{1,2}|([A-HK-Y][0-9]([0-9ABEHMNPRV-Y])?)|[0-9][A-HJKPS-UW]) ?[0-9][ABD-HJLNP-UW-Z]{2})$/i;

export function normalisePostcode(value: string): string | null {
  const v = (value || '').trim().replace(/\s+/g, '').toUpperCase();
  if (!UK_POSTCODE.test(v)) return null;
  return `${v.slice(0, -3)} ${v.slice(-3)}`;
}

export function validPhone(value: string): boolean {
  const v = (value || '').trim();
  if (!/^\+?[0-9 ]+$/.test(v)) return false;
  const digits = v.replace(/[^0-9]/g, '').length;
  return digits >= 10 && digits <= 15;
}

/**
 * Text for an order or payment refusal. The API answers 403 when checkout is switched off for this visitor:
 * English shoppers see the API's own message, Turkish shoppers the Turkish preview notice.
 */
export function refusalText(error: { status?: number; message?: string } | null | undefined, preview: string, fallback: string, tr: boolean): string {
  if (error?.status === 403) return tr ? preview : error.message || preview;
  return error?.message || fallback;
}
