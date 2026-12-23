import { addDays, FIRST_YEAR, weekday, yearOf } from '../../shared/dates'
import type { CalendarEntry } from '../../shared/ledger'

/** Months are counted from year 0, so moving across a new year is plain arithmetic. */
export const monthIndex = (iso: string): number => yearOf(iso) * 12 + Number(iso.slice(5, 7)) - 1

export const monthOf = (index: number) => ({ year: Math.floor(index / 12), month: (index % 12) + 1 })

export const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i)

export function firstDay(index: number): string {
  const { year, month } = monthOf(index)
  return `${year}-${String(month).padStart(2, '0')}-01`
}

export function daysOf(index: number): string[] {
  const first = firstDay(index)
  const count = Number(addDays(firstDay(index + 1), -1).slice(8))
  return range(0, count - 1).map((offset) => addDays(first, offset))
}

/** From 0 for Monday to 6 for Sunday. */
export const columnOf = (iso: string): number => (weekday(iso) + 6) % 7

const YEARS_AHEAD = 2

export const lastYear = (today: string): number => yearOf(today) + YEARS_AHEAD

/** Every year the calendar can show. */
export const yearsShown = (today: string): number[] => range(FIRST_YEAR, lastYear(today))

/** How many months the main picture shows. */
export const SHOWN = 3

export const isShown = (start: number, month: number): boolean => month >= start && month < start + SHOWN

export function clampStart(start: number, today: string): number {
  const last = lastYear(today) * 12 + 11
  return Math.min(Math.max(start, FIRST_YEAR * 12), last - SHOWN + 1)
}

/**
 * This month, or the month of a missed deadline when both it and today fit in the window. The nearest deadline ahead
 * comes first, though: the window does not start so early that it ends before that one.
 */
export function homeStart(today: string, next: CalendarEntry | null, due: CalendarEntry | null): number {
  const current = monthIndex(today)
  const missed = next?.status === 'overdue' ? monthIndex(next.date) : current
  if (!isShown(missed, current)) return current
  const ahead = due ? monthIndex(due.date) : current
  return isShown(current, ahead) && !isShown(missed, ahead) ? current : missed
}

/** The year most of the window lies in: in December that is already the next one. */
export const mainYear = (start: number): number => monthOf(start + 1).year

/** The year of the nearest deadline ahead when the window shows it, since that is the year still worth downloading. */
export const homeYear = (start: number, due: CalendarEntry | null): number =>
  due && isShown(start, monthIndex(due.date)) ? yearOf(due.date) : mainYear(start)

/** The twelve months of a year, with the months of the window that stick out of it. */
export function stripMonths(year: number, start: number): number[] {
  const first = year * 12
  const last = first + 11
  const end = start + SHOWN - 1
  return end < first || start > last ? range(first, last) : range(Math.min(first, start), Math.max(last, end))
}
