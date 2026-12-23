import { daysBetween } from '../../shared/dates'
import type { CalendarEntry } from '../../shared/ledger'

/** `weekend` is the official date of the next deadline when the Friday before it is the day to act on. */
export type MarkKind = 'due' | 'weekend' | 'late' | 'done' | 'later' | 'untracked'

export interface Runway {
  from: string
  to: string
  /** A band over two or three months would shout about something that is far away, so it is paler. */
  tone: 'near' | 'far' | 'late'
}

const FAR_DAYS = 31

export interface Plan {
  today: string
  entries: CalendarEntry[]
  /** The earliest deadline that is not done, overdue ones first. */
  next: CalendarEntry | null
  /** The nearest one that is still ahead; differs from `next` when something is overdue. */
  due: CalendarEntry | null
  /** The day to act on for `due`: the Friday before a weekend deadline, until it has passed. */
  dueDay: string | null
  runway: Runway | null
}

const actBy = ({ date, finishBy }: CalendarEntry, today: string) => (finishBy && finishBy >= today ? finishBy : date)

export function planOf(today: string, entries: CalendarEntry[], next: CalendarEntry | null): Plan {
  // The calendar reaches further ahead than `next` does, so without a next deadline there is nothing to mark.
  const due = (next && entries.find((entry) => entry.status === 'upcoming')) ?? null
  const dueDay = due && actBy(due, today)
  let runway: Runway | null = null
  if (next?.status === 'overdue') runway = { from: next.date, to: today, tone: 'late' }
  else if (dueDay) runway = { from: today, to: dueDay, tone: daysBetween(today, dueDay) > FAR_DAYS ? 'far' : 'near' }
  return { today, entries, next, due, dueDay, runway }
}

export function markOf(entry: CalendarEntry, { due, dueDay }: Plan): MarkKind {
  if (entry.status === 'overdue') return 'late'
  if (entry.status === 'upcoming') return entry !== due ? 'later' : entry.date === dueDay ? 'due' : 'weekend'
  return entry.status
}

export const entryKey = ({ date, kind }: CalendarEntry): string => `${date}-${kind}`

export const dayOf = (iso: string): string => String(Number(iso.slice(8)))
