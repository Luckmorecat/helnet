import { FIRST_DATE, FIRST_YEAR, isIsoDate, LAST_YEAR } from './dates'
import { AppError, type ErrorCode } from './errors'
import {
  CURRENCIES,
  QUARTERS,
  TAX_KINDS,
  type Currency,
  type Opening,
  type PaymentInput,
  type Quarter,
  type TaxKind,
  type TaxPayment,
  type YearSettings,
} from './model'
import { RATE_SCALE } from './money'

export const MAX_NOTE_LENGTH = 200
export const MAX_PAYMENT = 10_000_000_000
const MAX_TOTAL = 10_000_000_000_000
const MIN_RATE = RATE_SCALE
const MAX_RATE = 1000 * RATE_SCALE

export type Fields = Record<string, unknown>

export function readObject(value: unknown): Fields {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new AppError('invalid_request')
  return value as Fields
}

export function readInteger(value: unknown, min: number, max: number, code: ErrorCode): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) throw new AppError(code)
  return value
}

export const readAmount = (value: unknown, min = 1, max = MAX_PAYMENT): number =>
  readInteger(value, min, max, 'invalid_amount')

export const readTotal = (value: unknown): number => readAmount(value, 0, MAX_TOTAL)

export const readLimit = (value: unknown): number => readAmount(value, 1, MAX_TOTAL)

/** Quarter differences may be negative, for example when an earlier quarter was over-declared. */
export const readSignedTotal = (value: unknown): number => readAmount(value, -MAX_TOTAL, MAX_TOTAL)

export const readYear = (value: unknown): number => readInteger(value, FIRST_YEAR, LAST_YEAR, 'invalid_year')

export function readQuarter(value: unknown): Quarter {
  if (!QUARTERS.includes(value as Quarter)) throw new AppError('invalid_quarter')
  return value as Quarter
}

export function readPastDate(value: unknown, today: string): string {
  if (!isIsoDate(value)) throw new AppError('invalid_date')
  if (value > today) throw new AppError('future_date')
  if (value < FIRST_DATE) throw new AppError('date_too_early')
  return value
}

export const isRateInRange = (rate: number): boolean => rate >= MIN_RATE && rate <= MAX_RATE

export function readRate(value: unknown, currency: Currency): number | null {
  if (value === null) return null
  const rate = readInteger(value, MIN_RATE, MAX_RATE, 'invalid_rate')
  if (currency === 'UAH') throw new AppError('invalid_rate')
  return rate
}

export function readPaymentInput(value: unknown, today: string): PaymentInput {
  const { date, currency, amount, rate, note } = readObject(value)
  if (!CURRENCIES.includes(currency as Currency)) throw new AppError('invalid_currency')
  if (typeof note !== 'string' || note.trim().length > MAX_NOTE_LENGTH) throw new AppError('invalid_note')
  return {
    date: readPastDate(date, today),
    currency: currency as Currency,
    amount: readAmount(amount),
    rate: readRate(rate, currency as Currency),
    note: note.trim(),
  }
}

export function readSettings(year: unknown, value: unknown): YearSettings {
  const { incomeLimit, esvMonthly } = readObject(value)
  return {
    year: readYear(year),
    incomeLimit: readLimit(incomeLimit),
    esvMonthly: readAmount(esvMonthly, 0),
  }
}

export function readOpening(year: unknown, value: unknown): Opening {
  const { throughQuarter, income, singleTax, levy } = readObject(value)
  const quarter = readQuarter(throughQuarter)
  if (quarter === 4) throw new AppError('invalid_quarter')
  return {
    year: readYear(year),
    throughQuarter: quarter,
    income: readTotal(income),
    singleTax: readTotal(singleTax),
    levy: readTotal(levy),
  }
}

export function readTaxPayment(year: unknown, quarter: unknown, value: unknown, today: string): Omit<TaxPayment, 'id'> {
  const { kind, amount, date } = readObject(value)
  if (!TAX_KINDS.includes(kind as TaxKind)) throw new AppError('invalid_request')
  return {
    year: readYear(year),
    quarter: readQuarter(quarter),
    kind: kind as TaxKind,
    amount: readAmount(amount),
    date: readPastDate(date, today),
  }
}
