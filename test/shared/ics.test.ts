import { describe, expect, it } from 'vitest'
import { deadlinesInYear } from '../../src/shared/deadlines'
import { buildIcs } from '../../src/shared/ics'

const text = {
  calendarName: 'ФОП: строки',
  title: (d: { kind: string; quarter: number; year: number }) => `Строк; ${d.kind}, ${d.quarter} квартал ${d.year}`,
  description: (d: { finishBy: string | null }) =>
    `Довгий опис, який точно не вміститься в один рядок файлу календаря${d.finishBy ? `, до ${d.finishBy}` : ''}`,
}
const ics = (year: number, now = '2026-12-22T10:00:00Z') => buildIcs(deadlinesInYear(year), text, new Date(now))
const unfold = (file: string) => file.replaceAll('\r\n ', '').split('\r\n')

describe('AC-18: calendar file', () => {
  it('has exactly the 12 all-day deadlines of 2027, each with a reminder', () => {
    const lines = unfold(ics(2027))
    expect(lines.filter((l) => l.startsWith('DTSTART')).map((l) => l.split(':')[1])).toEqual([
      '20270120', '20270209', '20270219', '20270420', '20270510', '20270520',
      '20270720', '20270809', '20270819', '20271020', '20271109', '20271119',
    ])
    expect(lines.filter((l) => l.startsWith('DTSTART')).every((l) => l.startsWith('DTSTART;VALUE=DATE:'))).toBe(true)
    expect(lines).toContain('DTEND;VALUE=DATE:20270121')
    expect(lines.filter((l) => l === 'BEGIN:VALARM')).toHaveLength(12)
  })
  it('keeps the same unique IDs in every download', () => {
    const uids = (file: string) => unfold(file).filter((l) => l.startsWith('UID:'))
    expect(uids(ics(2027))).toEqual(uids(ics(2027, '2027-05-01T00:00:00Z')))
    expect(new Set([...uids(ics(2027)), ...uids(ics(2028))]).size).toBe(24)
  })
  it('escapes text and folds lines at 75 bytes', () => {
    const file = ics(2027)
    expect(unfold(file)).toContain('SUMMARY:Строк\\; esv\\, 4 квартал 2026')
    expect(file.endsWith('END:VCALENDAR\r\n')).toBe(true)
    for (const line of file.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
  })
})
