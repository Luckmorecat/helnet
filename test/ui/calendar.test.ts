import { describe, expect, it } from 'vitest'
import { calendarOf, nextDeadline } from '../../src/shared/ledger'
import type { AppData } from '../../src/shared/model'
import {
  clampStart,
  columnOf,
  daysOf,
  homeStart,
  homeYear,
  mainYear,
  monthIndex,
  range,
  stripMonths,
  yearsShown,
} from '../../src/ui/calendar/months'
import { markOf, planOf } from '../../src/ui/calendar/plan'
import { data, declare, payment } from '../shared/build'

const home = (today: string, state: AppData = secondQuarter) => {
  const { next, due } = plan(state, today)
  return homeStart(today, next, due)
}

const month = (yearMonth: string) => monthIndex(`${yearMonth}-01`)

function plan(state: AppData, today: string) {
  const entries = yearsShown(today).flatMap((year) => calendarOf(state, year, today))
  const made = planOf(today, entries, nextDeadline(state, today))
  const mark = (date: string) => markOf(entries.find((entry) => entry.date === date)!, made)
  return { ...made, mark }
}

/** Tracked since the second quarter, with its ЄСВ paid and its declaration still to file. */
const secondQuarter = data({
  payments: [payment({ date: '2026-05-14' })],
  taxPayments: [{ id: 't1', year: 2026, quarter: 2, kind: 'esv', amount: 570_702, date: '2026-07-16' }],
})

describe('calendar months', () => {
  it('lists the days of a month, Monday first', () => {
    expect(daysOf(month('2028-02'))).toHaveLength(29)
    expect(daysOf(month('2026-12')).at(-1)).toBe('2026-12-31')
    expect(columnOf('2026-11-02')).toBe(0)
    expect(columnOf('2026-11-01')).toBe(6)
  })

  it('keeps the window within the years the calendar covers', () => {
    expect(clampStart(month('2024-12'), '2026-11-03')).toBe(month('2025-01'))
    expect(clampStart(month('2029-01'), '2026-11-03')).toBe(month('2028-10'))
    expect(clampStart(month('2026-12'), '2026-11-03')).toBe(month('2026-12'))
  })

  it('opens on this month, or on a missed deadline while today fits in the same window', () => {
    expect(home('2026-08-05')).toBe(month('2026-08'))
    expect(home('2026-09-14')).toBe(month('2026-08'))
    expect(home('2026-10-14')).toBe(month('2026-08'))
    expect(home('2026-11-14')).toBe(month('2026-11'))
  })

  it('does not open so early on a missed deadline that the next one ahead is left out', () => {
    const paid = { id: 't2', year: 2026, quarter: 3, kind: 'esv', amount: 570_702, date: '2026-10-16' } as const
    const state = { ...secondQuarter, taxPayments: [...secondQuarter.taxPayments, paid] }
    expect(plan(state, '2026-10-25').due?.date).toBe('2026-11-09')
    expect(home('2026-10-25', state)).toBe(month('2026-10'))
  })

  it('opens the strip on the year of the next deadline ahead when the window shows it', () => {
    const strip = (today: string) => homeYear(home(today, data()), plan(data(), today).due)
    expect(strip('2026-10-05')).toBe(2026)
    expect(strip('2026-11-25')).toBe(2027)
    expect(strip('2026-12-23')).toBe(2027)
    expect(strip('2027-01-05')).toBe(2027)
  })

  it('shows a whole year in the strip, and the months of the window outside it', () => {
    expect(mainYear(month('2026-11'))).toBe(2026)
    expect(mainYear(month('2026-12'))).toBe(2027)
    expect(stripMonths(2026, month('2026-05'))).toEqual(range(month('2026-01'), month('2026-12')))
    expect(stripMonths(2026, month('2026-11'))).toEqual(range(month('2026-01'), month('2027-01')))
    expect(stripMonths(2027, month('2026-12'))).toEqual(range(month('2026-12'), month('2027-12')))
    expect(stripMonths(2025, month('2026-11'))).toEqual(range(month('2025-01'), month('2025-12')))
  })
})

describe('calendar plan', () => {
  it('runs from today to the next deadline, also across the new year', () => {
    const settled = plan(data(), '2026-12-23')
    expect(settled.dueDay).toBe('2027-01-20')
    expect(settled.runway).toEqual({ from: '2026-12-23', to: '2027-01-20', tone: 'near' })
    expect(plan(data(), '2026-11-20').runway?.tone).toBe('far')
  })

  it('aims at the Friday before a weekend deadline until it has passed', () => {
    const before = plan(secondQuarter, '2026-08-05')
    expect(before.next?.date).toBe('2026-08-09')
    expect(before.runway).toEqual({ from: '2026-08-05', to: '2026-08-07', tone: 'near' })
    expect(before.mark('2026-08-09')).toBe('weekend')

    expect(plan(secondQuarter, '2026-08-07').dueDay).toBe('2026-08-07')

    const after = plan(secondQuarter, '2026-08-08')
    expect(after.dueDay).toBe('2026-08-09')
    expect(after.mark('2026-08-09')).toBe('due')
  })

  it('shows a missed deadline and the one still ahead', () => {
    const late = plan(secondQuarter, '2026-08-14')
    expect(late.next).toMatchObject({ date: '2026-08-09', status: 'overdue' })
    expect(late.due).toMatchObject({ date: '2026-08-19', status: 'upcoming' })
    expect(late.runway).toEqual({ from: '2026-08-09', to: '2026-08-14', tone: 'late' })
    expect(late.mark('2026-08-09')).toBe('late')
    expect(late.mark('2026-08-19')).toBe('due')
    expect(late.mark('2026-10-20')).toBe('later')
  })

  it('marks what is done and what is not tracked', () => {
    const declared = plan(declare(secondQuarter, 2026, 2, '2026-08-05'), '2026-08-14')
    expect(declared.mark('2026-07-20')).toBe('done')
    expect(declared.mark('2026-08-09')).toBe('done')
    expect(declared.mark('2026-04-20')).toBe('untracked')
    expect(declared.next?.date).toBe('2026-08-19')
  })

  it('marks nothing as due when there is no next deadline', () => {
    const { entries } = plan(data(), '2026-12-23')
    expect(planOf('2026-12-23', entries, null)).toMatchObject({ due: null, dueDay: null, runway: null })
  })
})
