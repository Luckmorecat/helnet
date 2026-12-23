import type { Quarter } from './model'

export interface QuarterRef {
  year: number
  quarter: Quarter
}

export const FIRST_YEAR = 2025
export const FIRST_DATE = '2025-01-01'
export const LAST_YEAR = 2100

const DAY_MS = 86_400_000

// "Europe/Kiev" is the older alias of "Europe/Kyiv" and is known to every runtime.
const kyivDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Kiev',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function kyivToday(now: Date = new Date()): string {
  const parts = Object.fromEntries(kyivDate.formatToParts(now).map((part) => [part.type, part.value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}

const toIso = (date: Date) => date.toISOString().slice(0, 10)
const toUtc = (iso: string) => new Date(`${iso}T00:00:00Z`)

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = toUtc(value)
  return !Number.isNaN(date.getTime()) && toIso(date) === value
}

export function addDays(iso: string, days: number): string {
  const date = toUtc(iso)
  date.setUTCDate(date.getUTCDate() + days)
  return toIso(date)
}

/** Whole days from one date to another; negative when the second is earlier. */
export const daysBetween = (from: string, to: string): number =>
  Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / DAY_MS)

export const weekday = (iso: string): number => toUtc(iso).getUTCDay()

export const yearOf = (iso: string): number => Number(iso.slice(0, 4))

export const quarterOf = (iso: string): QuarterRef => ({
  year: yearOf(iso),
  quarter: Math.ceil(Number(iso.slice(5, 7)) / 3) as Quarter,
})

export const quarterStart = (year: number, quarter: Quarter): string =>
  `${year}-${String(quarter * 3 - 2).padStart(2, '0')}-01`

export const quarterEnd = (year: number, quarter: Quarter): string =>
  toIso(new Date(Date.UTC(year, quarter * 3, 0)))

/** A sortable number for comparing quarters across years. */
export const quarterIndex = ({ year, quarter }: QuarterRef): number => year * 4 + quarter - 1

export const quarterAt = (index: number): QuarterRef => ({
  year: Math.floor(index / 4),
  quarter: ((index % 4) + 1) as Quarter,
})
