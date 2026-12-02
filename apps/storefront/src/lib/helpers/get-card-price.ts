/**
 * One place for how a product's price is read and shown.
 * Prices in the store API are in major units (pounds, not pence).
 * Used by the product card, the listing (price sort, price filter, sale) and the product page.
 */

type Calc = {
  calculated_amount?: number | null;
  original_amount?: number | null;
  calculated_amount_with_tax?: number | null;
  original_amount_with_tax?: number | null;
  currency_code?: string | null;
} | null | undefined;

export type CardPrice = {
  /** Price to pay now (cheapest variant), or null when no variant has a price. */
  amount: number | null;
  /** Price before the reduction, only when it is higher than `amount`. */
  originalAmount: number | null;
  onSale: boolean;
  /** True when more than one variant price exists and they differ ("From £x"). */
  isRange: boolean;
  currency: string;
  /** Percentage off, rounded, when on sale. */
  percentOff: number | null;
  soldOut: boolean;
};

const GBP = 'GBP';

/** £12.50, £1,250 (whole pounds drop the pence). */
export function formatMoney(amount: number | null | undefined, currency: string = GBP): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '';
  const whole = Math.abs(amount - Math.round(amount)) < 0.005;
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: (currency || GBP).toUpperCase(),
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2
  }).format(amount);
}

/** Reads the amounts of one calculated_price object. */
export function readCalc(calc: Calc): { amount: number; original: number; currency: string } | null {
  if (!calc) return null;
  const amount = calc.calculated_amount_with_tax ?? calc.calculated_amount;
  if (amount === null || amount === undefined) return null;
  const original = calc.original_amount_with_tax ?? calc.original_amount ?? amount;
  return { amount, original, currency: (calc.currency_code || GBP).toUpperCase() };
}

type VariantLike = {
  calculated_price?: Calc;
  inventory_quantity?: number | null;
  manage_inventory?: boolean | null;
};
type ProductLike = { variants?: VariantLike[] | null } | null | undefined;

export function getCardPrice(product: ProductLike): CardPrice {
  const variants = product?.variants ?? [];
  const priced = variants
    .map((variant) => ({ variant, calc: readCalc(variant.calculated_price) }))
    .filter((entry): entry is { variant: VariantLike; calc: NonNullable<ReturnType<typeof readCalc>> } => !!entry.calc);

  const unitsKnown = variants.filter((v) => typeof v.inventory_quantity === 'number');
  const soldOut = variants.length > 0 && unitsKnown.length === variants.length && unitsKnown.every((v) => (v.inventory_quantity as number) <= 0);

  if (!priced.length) {
    return { amount: null, originalAmount: null, onSale: false, isRange: false, currency: GBP, percentOff: null, soldOut };
  }

  const cheapest = priced.reduce((best, entry) => (entry.calc.amount < best.calc.amount ? entry : best));
  const amounts = new Set(priced.map((entry) => entry.calc.amount));
  const onSale = cheapest.calc.original > cheapest.calc.amount + 0.001;

  return {
    amount: cheapest.calc.amount,
    originalAmount: onSale ? cheapest.calc.original : null,
    onSale,
    isRange: amounts.size > 1,
    currency: cheapest.calc.currency,
    percentOff: onSale ? Math.round(((cheapest.calc.original - cheapest.calc.amount) / cheapest.calc.original) * 100) : null,
    soldOut
  };
}

/** Same reading for one offer's `calculated_price` (product page, compare control). */
export function getOfferPrice(calc: Calc): { amount: number | null; originalAmount: number | null; onSale: boolean; currency: string } {
  const read = readCalc(calc);
  if (!read) return { amount: null, originalAmount: null, onSale: false, currency: GBP };
  const onSale = read.original > read.amount + 0.001;
  return { amount: read.amount, originalAmount: onSale ? read.original : null, onSale, currency: read.currency };
}
