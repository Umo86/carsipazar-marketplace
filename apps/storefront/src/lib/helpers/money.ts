import { isEmpty } from "./isEmpty"

type ConvertToLocaleParams = {
  amount: number
  currency_code: string
  minimumFractionDigits?: number
  maximumFractionDigits?: number
  locale?: string
}

export const convertToLocale = ({
  amount,
  currency_code,
  minimumFractionDigits,
  maximumFractionDigits,
  locale = "en-GB",
}: ConvertToLocaleParams) => {
  // Whole pounds drop the pence (£1,250); otherwise two decimals (£12.50).
  const whole = Math.abs(amount - Math.round(amount)) < 0.005
  if (minimumFractionDigits === undefined && maximumFractionDigits === undefined) {
    minimumFractionDigits = whole ? 0 : 2
    maximumFractionDigits = whole ? 0 : 2
  }
  return currency_code && !isEmpty(currency_code)
    ? new Intl.NumberFormat(locale, {
        style: "currency",
        currency: currency_code,
        minimumFractionDigits,
        maximumFractionDigits,
      }).format(amount)
    : amount.toString()
}
