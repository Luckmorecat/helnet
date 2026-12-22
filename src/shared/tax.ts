import type { YearSettings } from './model'
import { percentOf } from './money'

const DEFAULTS: YearSettings[] = [
  { year: 2025, incomeLimit: 933_600_000, esvMonthly: 176_000 },
  { year: 2026, incomeLimit: 1_009_104_900, esvMonthly: 190_234 },
  { year: 2027, incomeLimit: 1_114_018_200, esvMonthly: 210_012 },
]

export const defaultSettings = (year: number): YearSettings | null =>
  DEFAULTS.find((entry) => entry.year === year) ?? null

export interface AccruedTax {
  withinLimit: number
  excess: number
  singleTax: number
  levy: number
}

/** Tax on the whole income since 1 January; quarters are differences between two of these. */
export function accruedTax(ytdIncome: number, incomeLimit: number): AccruedTax {
  const withinLimit = Math.min(ytdIncome, incomeLimit)
  const excess = ytdIncome - withinLimit
  return {
    withinLimit,
    excess,
    singleTax: percentOf(withinLimit, 5) + percentOf(excess, 15),
    levy: percentOf(ytdIncome, 1),
  }
}
