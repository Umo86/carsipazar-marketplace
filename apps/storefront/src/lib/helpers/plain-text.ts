/** Strips tags and collapses spaces, for one-line descriptions taken from rich text. */
export const plainText = (html?: string | null, locale?: string) => {
  const text = (html ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
  // The one sentence of shop copy that is ours, not the shop's: shown in Turkish on /tr.
  return locale === 'tr' ? text.replace(/Sample shop for demonstration\.$/, 'Gösteri amaçlı örnek mağaza.') : text;
};

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
