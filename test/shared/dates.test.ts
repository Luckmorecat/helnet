import { describe, expect, it } from 'vitest'
import { addDays, daysBetween, isIsoDate, kyivToday, quarterEnd, quarterOf } from '../../src/shared/dates'
import { deadlinesInYear, deadlinesOf } from '../../src/shared/deadlines'

describe('dates', () => {
  it('uses the Kyiv calendar day in winter and summer', () => {
    expect(kyivToday(new Date('2026-12-31T21:59:59Z'))).toBe('2026-12-31')
    expect(kyivToday(new Date('2026-12-31T22:00:00Z'))).toBe('2027-01-01')
    expect(kyivToday(new Date('2026-06-30T21:00:00Z'))).toBe('2026-07-01')
  })
  it('accepts only real calendar dates', () => {
    expect(isIsoDate('2028-02-29')).toBe(true)
    for (const bad of ['2027-02-29', '2026-13-01', '2026-1-1', '18.12.2026', '', 5, '2026-12-18T00:00:00Z'])
      expect(isIsoDate(bad)).toBe(false)
  })
  it('maps dates to quarters', () => {
    expect(quarterOf('2026-03-31')).toEqual({ year: 2026, quarter: 1 })
    expect(quarterOf('2026-10-01')).toEqual({ year: 2026, quarter: 4 })
    expect(quarterEnd(2026, 2)).toBe('2026-06-30')
    expect(addDays('2026-12-31', 40)).toBe('2027-02-09')
  })
  it('counts days between dates, also where the clocks change', () => {
    expect(daysBetween('2026-12-23', '2027-01-20')).toBe(28)
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2)
    expect(daysBetween('2026-08-14', '2026-08-09')).toBe(-5)
  })
})

describe('deadlines', () => {
  it('gives 20 Jan, 9 Feb and 19 Feb 2027 for Q4 2026', () => {
    expect(deadlinesOf(2026, 4).map((d) => [d.kind, d.date])).toEqual([
      ['esv', '2027-01-20'],
      ['declaration', '2027-02-09'],
      ['tax', '2027-02-19'],
    ])
  })
  it('gives the 12 deadlines of 2027', () => {
    expect(deadlinesInYear(2027).map((d) => d.date)).toEqual([
      '2027-01-20', '2027-02-09', '2027-02-19', '2027-04-20', '2027-05-10', '2027-05-20',
      '2027-07-20', '2027-08-09', '2027-08-19', '2027-10-20', '2027-11-09', '2027-11-19',
    ])
  })
  it('hints at the Friday before a weekend deadline only', () => {
    const tax = deadlinesOf(2027, 4)[2]!
    expect([tax.date, tax.finishBy]).toEqual(['2028-02-19', '2028-02-18'])
    expect(deadlinesOf(2026, 2).map((d) => [d.date, d.finishBy])).toEqual([
      ['2026-07-20', null],
      ['2026-08-09', '2026-08-07'],
      ['2026-08-19', null],
    ])
  })
  it('starts with 2025, the first supported year', () => {
    expect(deadlinesInYear(2025)).toHaveLength(9)
  })
})
