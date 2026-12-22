import type { Currency } from './model'
import { parseRate } from './money'
import { isRateInRange } from './validate'

export type ForeignCurrency = Exclude<Currency, 'UAH'>

export const nbuUrl = (currency: ForeignCurrency, date: string): string =>
  `https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?valcode=${currency}&date=${date.replaceAll('-', '')}&json`

/** The scaled rate, or null unless the answer is for exactly the requested currency and date. */
export function parseNbuRate(body: unknown, currency: ForeignCurrency, date: string): number | null {
  if (!Array.isArray(body)) return null
  const expectedDate = date.split('-').reverse().join('.')
  const entry = body.find((item) => item?.cc === currency && item?.exchangedate === expectedDate)
  const rate = parseRate(entry?.rate)
  return rate !== null && isRateInRange(rate) ? rate : null
}
