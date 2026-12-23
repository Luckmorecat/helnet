import { quarterIndex, yearOf } from '../../../../shared/dates'
import type { Deadline } from '../../../../shared/deadlines'
import type { CalendarEntry } from '../../../../shared/ledger'
import { daysBetween, isOpen } from '../shared'

/** What the user has unfolded: the first year of the past and the last year of the future; null when folded. */
export interface Range {
  from: number | null
  to: number | null
}

/**
 * The stretch of rail that leads to a stop.
 * `late` runs from a missed deadline towards today, `ahead` from today to the next deadline.
 */
export interface Gap {
  kind: 'late' | 'ahead' | 'later' | 'plain'
  days: number
  /** A year that starts within the stretch, and how far along it (0 to 1). */
  year: { number: number; at: number } | null
}

export interface Stop {
  /** null is today. */
  entry: CalendarEntry | null
  /** The day it stands for on the rail: for the next deadline this may be the Friday before a weekend. */
  date: string
  gap: Gap | null
}

export interface Timeline {
  stops: Stop[]
  /** The first deadline from today on that is not done; null when nothing has to be done. */
  upcoming: CalendarEntry | null
  hasMore: boolean
}

/** The day to act on: the Friday before a weekend, unless that Friday has passed. */
export const actBy = ({ date, finishBy }: Deadline, today: string): string =>
  finishBy !== null && finishBy >= today ? finishBy : date

function gapBetween(from: string, to: string, kind: Gap['kind'], today: string): Gap {
  const length = daysBetween(from, to)
  const year = yearOf(to)
  return {
    kind,
    // Settled deadlines may lie between today and the next one, but the countdown is always from today.
    days: kind === 'ahead' ? daysBetween(today, to) : length,
    year: year === yearOf(from) ? null : { number: year, at: daysBetween(from, `${year}-01-01`) / length },
  }
}

export function buildTimeline(
  entries: CalendarEntry[],
  next: CalendarEntry | null,
  today: string,
  { from, to }: Range,
): Timeline {
  const past = entries.filter((e) => e.date < today)
  const ahead = entries.filter((e) => e.date >= today)
  const lastDone = past.findLast((e) => e.status === 'done')
  const upcoming = (next && ahead.find(isOpen)) ?? null

  const shownPast = past.filter((e) => isOpen(e) || e === lastDone || (from !== null && yearOf(e.date) >= from))
  const shownAhead = ahead.filter(
    (e) =>
      (to !== null && yearOf(e.date) <= to) ||
      (upcoming !== null && quarterIndex(e) <= quarterIndex(upcoming) + 1),
  )

  const points: Omit<Stop, 'gap'>[] = [
    ...shownPast.map((entry) => ({ entry, date: entry.date })),
    { entry: null, date: today },
    ...shownAhead.map((entry) => ({ entry, date: entry === upcoming ? actBy(entry, today) : entry.date })),
  ]
  const kindOf = (index: number): Gap['kind'] => {
    const { entry, date } = points[index]!
    if (date <= today && points[index - 1]?.entry?.status === 'overdue') return 'late'
    if (entry && entry === upcoming) return 'ahead'
    return upcoming !== null && date > upcoming.date ? 'later' : 'plain'
  }

  return {
    upcoming,
    hasMore: shownAhead.length < ahead.length,
    stops: points.map((point, i) => {
      const previous = points[i - 1]
      return { ...point, gap: previous ? gapBetween(previous.date, point.date, kindOf(i), today) : null }
    }),
  }
}

const clamp = (min: number, value: number, max: number) => Math.min(max, Math.max(min, value))

export interface Drawing {
  height: number
  /** Height of one day when the stretch is drawn as one dash for each day. */
  day: number | null
  /** Where a new year starts, measured from the top. */
  year: number | null
}

/** Whole pixels for each day keep the dashes sharp. Beyond a month they would be too fine to count. */
function dashes(days: number, height: number) {
  const day = Math.max(4, Math.round(height / days))
  return days <= 31 ? { height: day * days, day } : { height: 124, day: null }
}

function lengthOf({ kind, days }: Gap): Omit<Drawing, 'year'> {
  if (days === 0) return { height: 0, day: null }
  switch (kind) {
    case 'ahead':
      return dashes(days, 72)
    case 'late':
      return days <= 10 ? dashes(days, 40) : { height: 56, day: null }
    case 'later':
      return { height: Math.round(clamp(32, 20 + days * 1.35, 112)), day: null }
    case 'plain':
      return { height: Math.round(clamp(12, days * 0.6, 40)), day: null }
  }
}

const YEAR_LABEL = 32

export function drawGap(gap: Gap): Drawing {
  const { height, day } = lengthOf(gap)
  if (!gap.year) return { height, day, year: null }
  const room = Math.max(height, YEAR_LABEL)
  // Close to the ends the label would touch the dates of the two points.
  return { height: room, day, year: Math.round(clamp(YEAR_LABEL / 2, gap.year.at * room, room - YEAR_LABEL / 2)) }
}
