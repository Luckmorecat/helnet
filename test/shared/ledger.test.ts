import { describe, expect, it } from 'vitest'
import { calendarOf, limitStatus, nextDeadline, viewQuarter, viewYear, yearsWithData } from '../../src/shared/ledger'
import type { TaxKind } from '../../src/shared/model'
import { data, declare, opening2026, payment, uah, unlock } from './build'

const JAN_2027 = '2027-01-15'
const DEC_2026 = '2026-12-22'

const ac6 = () => data({ openings: [opening2026()], payments: [payment()] })
const line = (view: ReturnType<typeof viewQuarter>, kind: TaxKind) => view.taxes[kind]

describe('quarter tax', () => {
  it('AC-6: opening total plus one USD payment', () => {
    const q4 = viewQuarter(ac6(), 2026, 4, DEC_2026)
    expect(q4.figures).toEqual({
      incomeLimit: 1_009_104_900,
      ytdIncome: 124_525_420,
      ytdSingleTax: 6_226_271,
      ytdLevy: 1_245_254,
      income: 4_525_420,
      singleTax: 226_271,
      levy: 45_254,
    })
    expect(q4.taxTotal).toBe(271_525)
  })

  it('AC-7: the part above the limit is taxed at 15%', () => {
    const state = data({
      openings: [opening2026({ income: 900_000_000, singleTax: 45_000_000, levy: 9_000_000 })],
      payments: [uah('2026-11-02', 200_000_000)],
    })
    const q4 = viewQuarter(state, 2026, 4, DEC_2026)
    expect(q4.helper).toMatchObject({ withinLimit: 1_009_104_900, excess: 90_895_100, singleTax: 19_089_510, levy: 2_000_000 })
  })

  it('accrues each quarter as the difference of year-to-date figures', () => {
    const state = data({ payments: [uah('2026-01-10', 10), uah('2026-04-10', 10), uah('2026-07-10', 9)] })
    const quarters = viewYear(state, 2026, DEC_2026).quarters
    expect(quarters.map((q) => q.figures!.singleTax)).toEqual([1, 0, 0, 0])
    expect(quarters.map((q) => q.figures!.ytdSingleTax)).toEqual([1, 1, 1, 1])
  })

  it('subtracts the declared, not the recomputed, tax of the opening total', () => {
    const state = data({
      openings: [opening2026({ throughQuarter: 1, income: 100_000, singleTax: 5_001, levy: 1_000 })],
      payments: [uah('2026-04-10', 100_000), uah('2026-07-10', 100_000)],
    })
    const quarters = viewYear(state, 2026, DEC_2026).quarters
    expect(quarters.slice(1, 3).map((q) => q.figures!.singleTax)).toEqual([4_999, 5_000])
  })

  it('does not carry income over to the next year', () => {
    const state = data({ payments: [uah('2025-12-31', 500_00), uah('2026-01-01', 100_00)] })
    expect(viewQuarter(state, 2026, 1, DEC_2026).ytdIncome).toBe(100_00)
  })

  it('AC-4: leaves a payment without a rate out of totals and marks the rest of the year incomplete', () => {
    const state = data({ payments: [payment({ date: '2026-04-01', rate: null }), uah('2026-04-02', 100_00)] })
    const quarters = viewYear(state, 2026, DEC_2026).quarters
    expect(quarters.map((q) => q.incomplete)).toEqual([false, true, true, true])
    expect(quarters[1]!.income).toBe(100_00)
  })

  it('AC-9: year settings override defaults for that year only, and a year without either has no figures', () => {
    const state = data({
      yearSettings: [{ year: 2026, incomeLimit: 100_00, esvMonthly: 1_00 }],
      payments: [uah('2025-01-10', 200_00), uah('2026-01-10', 200_00), uah('2028-01-10', 200_00)],
    })
    expect(viewQuarter(state, 2025, 1, '2028-06-01').figures!.singleTax).toBe(10_00)
    expect(viewQuarter(state, 2026, 1, '2028-06-01').figures!.singleTax).toBe(20_00)
    const q2028 = viewQuarter(state, 2028, 1, '2028-06-01')
    expect(q2028.figures).toBeNull()
    expect(q2028.income).toBe(200_00)
    expect(line(q2028, 'esv').amount).toBeNull()
  })
})

describe('phases', () => {
  it('names the state of each quarter', () => {
    const state = data({ openings: [opening2026({ throughQuarter: 2 })], payments: [uah('2026-10-10', 100_00)] })
    expect(viewYear(state, 2026, DEC_2026).quarters.map((q) => q.phase)).toEqual(['covered', 'covered', 'awaiting', 'open'])
    expect(viewQuarter(state, 2025, 4, DEC_2026).phase).toBe('untracked')
    expect(viewQuarter(state, 2027, 1, DEC_2026).phase).toBe('future')
    const declared = declare(state, 2026, 3, DEC_2026)
    expect(viewQuarter(declared, 2026, 3, DEC_2026).phase).toBe('declared')
    expect(viewQuarter(unlock(declared), 2026, 3, DEC_2026).phase).toBe('correcting')
  })

  it('lists every year from the first record to the current one', () => {
    expect(yearsWithData(data(), DEC_2026)).toEqual([2026])
    expect(yearsWithData(data({ payments: [uah('2025-02-01', 1)] }), '2027-03-01')).toEqual([2027, 2026, 2025])
  })
})

describe('corrections and paid tracking', () => {
  const paidInFull = () => {
    const declared = declare(ac6(), 2026, 4, JAN_2027)
    declared.taxPayments = [
      { id: 't1', year: 2026, quarter: 4, kind: 'singleTax', amount: 226_271, date: '2027-01-12' },
      { id: 't2', year: 2026, quarter: 4, kind: 'levy', amount: 45_254, date: '2027-01-12' },
    ]
    return declared
  }

  it('AC-12 and AC-14: shows the extra tax after unlocking and adding a payment', () => {
    const before = viewQuarter(paidInFull(), 2026, 4, JAN_2027)
    expect(before.changed).toBe(false)
    expect([line(before, 'singleTax').owed, line(before, 'levy').owed]).toEqual([0, 0])

    const corrected = unlock(paidInFull())
    corrected.payments.push(uah('2026-12-30', 2_250_000))
    const after = viewQuarter(corrected, 2026, 4, JAN_2027)
    expect(after.changed).toBe(true)
    expect(after.lastDeclared).toMatchObject({ singleTax: 226_271, levy: 45_254, ytdIncome: 124_525_420 })
    expect(after.figures!.singleTax - after.lastDeclared!.singleTax).toBe(112_500)
    expect(after.figures!.levy - after.lastDeclared!.levy).toBe(22_500)
    expect([line(after, 'singleTax').owed, line(after, 'levy').owed]).toEqual([112_500, 22_500])

    const again = viewQuarter(declare(corrected, 2026, 4, '2027-02-02'), 2026, 4, '2027-02-02')
    expect(again.changed).toBe(false)
    expect(again.declarations.map((d) => d.singleTax)).toEqual([338_771, 226_271])
  })

  it('AC-13: notices that a locked quarter no longer matches its snapshot', () => {
    let state = data({ payments: [uah('2026-01-10', 100_000), uah('2026-04-10', 100_000)] })
    state = declare(state, 2026, 2, DEC_2026)
    state.payments.push(uah('2026-02-01', 50_000))
    const q2 = viewQuarter(state, 2026, 2, DEC_2026)
    expect([q2.locked, q2.changed]).toEqual([true, true])
    expect([q2.lastDeclared!.ytdIncome, q2.figures!.ytdIncome]).toEqual([200_000, 250_000])

    const settings = declare(data({ payments: [uah('2026-01-10', 100_000)] }), 2026, 1, DEC_2026)
    settings.yearSettings = [{ year: 2026, incomeLimit: 50_000, esvMonthly: 0 }]
    expect(viewQuarter(settings, 2026, 1, DEC_2026).changed).toBe(true)
  })

  it('reports overpayment as a negative amount owed', () => {
    const state = ac6()
    state.taxPayments = [{ id: 't', year: 2026, quarter: 4, kind: 'levy', amount: 50_000, date: '2026-12-20' }]
    expect(line(viewQuarter(state, 2026, 4, DEC_2026), 'levy').owed).toBe(-4_746)
  })

  it('AC-14: adds up what is owed without letting an overpayment hide a debt', () => {
    const state = ac6()
    state.taxPayments = [{ id: 't', year: 2026, quarter: 4, kind: 'levy', amount: 50_000, date: '2026-12-20' }]
    const view = viewQuarter(state, 2026, 4, DEC_2026)
    expect([view.taxPaid, view.taxOwed, view.totalOwed]).toEqual([50_000, 226_271, 226_271 + 570_702])
  })

  it('AC-14: does not know what is owed for a year without settings, even after a payment', () => {
    const state = data({
      payments: [uah('2028-01-10', 200_00)],
      taxPayments: [{ id: 't', year: 2028, quarter: 1, kind: 'levy', amount: 2_00, date: '2028-05-10' }],
    })
    const view = viewQuarter(state, 2028, 1, '2028-06-01')
    expect([view.taxPaid, view.taxOwed, view.totalOwed]).toEqual([2_00, null, null])
    state.esvAmounts = [{ year: 2028, quarter: 1, amount: 0 }]
    expect(viewQuarter(state, 2028, 1, '2028-06-01').totalOwed).toBeNull()
    expect(calendarOf(state, 2028, '2028-06-01').find((d) => d.quarter === 1 && d.kind === 'tax')).toMatchObject({
      status: 'overdue',
      owed: null,
    })
  })

  it('AC-10: exposes the totals of covered quarters', () => {
    const quarters = viewYear(ac6(), 2026, DEC_2026).quarters
    const covered = { throughQuarter: 3, income: 120_000_000, singleTax: 6_000_000, levy: 1_200_000, taxTotal: 7_200_000 }
    expect(quarters.map((q) => q.covered)).toEqual([covered, covered, covered, null])
    expect(quarters[0]!.totalOwed).toBeNull()
  })

  it('AC-15: pre-fills ЄСВ for a quarter and accepts an amount for that quarter only', () => {
    const state = data({ esvAmounts: [{ year: 2027, quarter: 2, amount: 0 }] })
    const esv = (year: number, quarter: 1 | 2 | 3 | 4) => line(viewQuarter(state, year, quarter, JAN_2027), 'esv').amount
    expect([esv(2026, 4), esv(2027, 1), esv(2027, 2), esv(2027, 3)]).toEqual([570_702, 630_036, 0, 630_036])
  })
})

describe('limit', () => {
  it.each([
    [79_99, 'ok', 799],
    [80_00, 'near', 800],
    [100_00, 'near', 1000],
    [100_01, 'exceeded', 1000],
    [150_00, 'exceeded', 1500],
  ])('income %i of 100.00 is %s', (income, level, permille) =>
    expect(limitStatus(income as number, 100_00)).toEqual({ level, permille }),
  )
})

describe('calendar', () => {
  it('AC-17: statuses follow what was declared and paid', () => {
    const at = (state: ReturnType<typeof data>, today: string) =>
      calendarOf(state, 2027, today).slice(0, 3).map((d) => [d.date, d.status, d.amount, d.owed])
    const state = ac6()
    expect(at(state, DEC_2026)).toEqual([
      ['2027-01-20', 'upcoming', 570_702, 570_702],
      ['2027-02-09', 'upcoming', 271_525, null],
      ['2027-02-19', 'upcoming', 271_525, 271_525],
    ])
    expect(at(state, '2027-02-10').map((d) => d[1])).toEqual(['overdue', 'overdue', 'upcoming'])

    const settled = declare(ac6(), 2026, 4, JAN_2027)
    settled.taxPayments = (['singleTax', 'levy', 'esv'] as const).map((kind, i) => ({
      id: `t${i}`, year: 2026, quarter: 4 as const, kind, amount: [226_271, 45_254, 570_702][i]!, date: JAN_2027,
    }))
    expect(at(settled, '2027-03-01').map((d) => d[1])).toEqual(['done', 'done', 'done'])
    settled.taxPayments.pop()
    expect(at(settled, '2027-03-01').map((d) => d[1])).toEqual(['overdue', 'done', 'done'])
  })

  it('treats covered quarters as done and quarters before the first record as not tracked', () => {
    const statuses = calendarOf(ac6(), 2026, DEC_2026).map((d) => d.status)
    expect(statuses).toEqual([...Array(3).fill('untracked'), ...Array(9).fill('done')])
  })

  it('does not call the tax payment done before the quarter ends or before a zero quarter is declared', () => {
    const state = data({ payments: [uah('2026-10-01', 0)] })
    expect(calendarOf(state, 2027, DEC_2026)[2]!.status).toBe('upcoming')
    expect(calendarOf(state, 2027, '2027-02-20')[2]!.status).toBe('overdue')
    expect(calendarOf(declare(state, 2026, 4, JAN_2027), 2027, '2027-02-20')[2]!.status).toBe('done')
  })

  it('AC-4: marks amounts that leave out a payment without a rate', () => {
    const state = ac6()
    state.payments.push(payment({ date: '2026-12-30', amount: 900_000, rate: null }))
    const entries = calendarOf(state, 2027, '2027-01-21')
    expect(entries.map((d) => d.incomplete)).toEqual([false, true, true, ...Array(9).fill(false)])
    state.taxPayments = [{ id: 't', year: 2026, quarter: 4, kind: 'esv', amount: 570_702, date: JAN_2027 }]
    expect(nextDeadline(state, '2027-01-21')).toMatchObject({ kind: 'declaration', amount: 271_525, incomplete: true })
    expect(calendarOf(ac6(), 2027, '2027-01-21').some((d) => d.incomplete)).toBe(false)
  })

  it('AC-4: marks later quarters of the year too, but not ones without an amount', () => {
    const state = data({ payments: [payment({ date: '2026-02-01', rate: null })] })
    const incomplete = calendarOf(state, 2026, '2026-05-01').filter((d) => d.incomplete)
    expect(incomplete.map((d) => [d.quarter, d.kind])).toEqual([[1, 'declaration'], [1, 'tax'], [2, 'declaration'], [2, 'tax']])
  })

  it('finds the earliest deadline that is not done', () => {
    expect(nextDeadline(ac6(), DEC_2026)).toMatchObject({ date: '2027-01-20', kind: 'esv' })
    expect(nextDeadline(data(), DEC_2026)).toMatchObject({ date: '2027-01-20', kind: 'esv' })
  })
})
