import { addDays, FIRST_YEAR, quarterAt, quarterEnd, quarterIndex, weekday, yearOf, type QuarterRef } from './dates'
import type { Quarter } from './model'

export type DeadlineKind = 'esv' | 'declaration' | 'tax'

export interface Deadline extends QuarterRef {
  kind: DeadlineKind
  date: string
  /** The Friday before, when the deadline falls on a weekend. */
  finishBy: string | null
}

const DECLARATION_DAYS = 40
const PAYMENT_DAYS_AFTER_DECLARATION = 10

function fridayBefore(iso: string): string | null {
  const day = weekday(iso)
  if (day === 6) return addDays(iso, -1)
  if (day === 0) return addDays(iso, -2)
  return null
}

export function deadlinesOf(year: number, quarter: Quarter): Deadline[] {
  const end = quarterEnd(year, quarter)
  const declaration = addDays(end, DECLARATION_DAYS)
  const dates: [DeadlineKind, string][] = [
    ['esv', addDays(end, 20)],
    ['declaration', declaration],
    ['tax', addDays(declaration, PAYMENT_DAYS_AFTER_DECLARATION)],
  ]
  return dates.map(([kind, date]) => ({ kind, date, year, quarter, finishBy: fridayBefore(date) }))
}

export function deadlinesInYear(year: number): Deadline[] {
  const firstIndex = quarterIndex({ year: year - 1, quarter: 4 })
  return [0, 1, 2, 3]
    .map((offset) => quarterAt(firstIndex + offset))
    .filter((ref) => ref.year >= FIRST_YEAR)
    .flatMap((ref) => deadlinesOf(ref.year, ref.quarter))
    .filter((deadline) => yearOf(deadline.date) === year)
}
