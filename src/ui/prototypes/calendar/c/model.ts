import { quarterEnd, quarterStart, type QuarterRef } from '../../../../shared/dates'
import { calendarOf, type CalendarEntry } from '../../../../shared/ledger'
import { QUARTERS, type AppData } from '../../../../shared/model'
import { daysBetween } from '../shared'

/** A quarter with its three deadlines, always ЄСВ, declaration, tax. */
export interface Round extends QuarterRef {
  steps: CalendarEntry[]
  starts: string
  ends: string
}

/** The rounds of a tax year. The deadlines of the fourth quarter are in the next calendar year. */
export function roundsOf(data: AppData, year: number, today: string): Round[] {
  const entries = [year, year + 1].flatMap((y) => calendarOf(data, y, today)).filter((entry) => entry.year === year)
  return QUARTERS.map((quarter) => ({
    year,
    quarter,
    steps: entries.filter((entry) => entry.quarter === quarter),
    starts: quarterStart(year, quarter),
    ends: quarterEnd(year, quarter),
  }))
}

export type Tone = 'done' | 'untracked' | 'overdue' | 'due' | 'later'

export const isSame = (a: CalendarEntry, b: CalendarEntry | null): boolean =>
  b !== null && a.date === b.date && a.kind === b.kind

export function toneOf(entry: CalendarEntry, upcoming: CalendarEntry | null): Tone {
  if (entry.status !== 'upcoming') return entry.status
  return isSame(entry, upcoming) ? 'due' : 'later'
}

/** The day to act on: the Friday before a weekend deadline while it is still ahead. */
export const actBy = ({ date, finishBy }: CalendarEntry, today: string): string =>
  finishBy && finishBy >= today ? finishBy : date

/** ЄСВ and tax together; the declaration repeats the tax, so it is left out. */
export function totalOf({ steps }: Round): number | null {
  const amounts = steps.filter((step) => step.kind !== 'declaration' && step.status !== 'untracked').map((s) => s.amount)
  if (!amounts.length || amounts.includes(null)) return null
  return amounts.reduce<number>((sum, amount) => sum + amount!, 0)
}

/** January of the tax year to the end of February of the next, when the fourth quarter is reported. */
export function scaleOf(year: number) {
  const start = `${year}-01-01`
  const days = daysBetween(start, `${year + 1}-03-01`)
  const percent = (day: number) => (day / days) * 100
  return {
    startOf: (iso: string) => percent(daysBetween(start, iso)),
    endOf: (iso: string) => percent(daysBetween(start, iso) + 1),
    /** The middle of the day, so that the distance between two dates is a whole number of days. */
    middleOf: (iso: string) => percent(daysBetween(start, iso) + 0.5),
  }
}

export type Scale = ReturnType<typeof scaleOf>
