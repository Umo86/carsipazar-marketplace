/** Named colours used by the colour filter and the product page swatches. Data, not decoration. */
const COLOURS: Record<string, string> = {
  black: '#111111',
  white: '#ffffff',
  grey: '#8a8a8a',
  gray: '#8a8a8a',
  silver: '#c4c4c4',
  charcoal: '#3b3b3b',
  cream: '#f3ead8',
  ivory: '#f6f1e3',
  beige: '#d8c3a5',
  camel: '#b98b55',
  tan: '#c8a074',
  brown: '#6b4528',
  chocolate: '#4a2c1a',
  red: '#c8202f',
  burgundy: '#6d1a2b',
  maroon: '#6d1a2b',
  pink: '#e9a0b4',
  rose: '#d98a9e',
  orange: '#e8832a',
  rust: '#a9501f',
  yellow: '#f0c93b',
  mustard: '#d1a21c',
  gold: '#c9a227',
  green: '#2f8f4e',
  olive: '#70752f',
  khaki: '#a49a5f',
  teal: '#1f7a7a',
  turquoise: '#2bb3b1',
  blue: '#2f6fd1',
  navy: '#17284f',
  'light blue': '#9cc3ea',
  purple: '#6f3d9c',
  lilac: '#b9a3d6',
  denim: '#3f5f8f'
};

export const colourHex = (name: string): string | null => COLOURS[name.trim().toLowerCase()] ?? null;

export const isMultiColour = (name: string) => /^multi/i.test(name.trim());
