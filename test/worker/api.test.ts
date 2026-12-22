import { beforeEach, describe, expect, it } from 'vitest'
import { viewQuarter } from '../../src/shared/ledger'
import { ok, opening, refused, setNow, usd } from './client'

beforeEach(() => void setNow('2026-12-22T10:00:00Z'))

describe('payments', () => {
  it('AC-1: stores the payment with its rate and note', async () => {
    const data = await ok('POST', '/api/payments', usd({ note: 'Invoice 7' }))
    expect(data.payments).toEqual([{ id: expect.any(String), ...usd({ note: 'Invoice 7' }) }])
    expect(await ok('GET', '/api/data')).toEqual(data)
  })

  it.each([
    [{ date: '2026-12-23' }, 'future_date'],
    [{ date: '2024-12-31' }, 'date_too_early'],
    [{ amount: 0 }, 'invalid_amount'],
    [{ amount: -5 }, 'invalid_amount'],
    [{ currency: 'GBP' }, 'invalid_currency'],
  ])('AC-3: refuses %j', async (over, code) => {
    expect(await refused('POST', '/api/payments', usd(over))).toBe(code)
    const [stored] = (await ok('POST', '/api/payments', usd())).payments
    expect(await refused('PUT', `/api/payments/${stored!.id}`, usd(over))).toBe(code)
  })

  it('AC-3: takes the current day from Kyiv, not UTC', async () => {
    setNow('2026-12-22T22:30:00Z')
    await ok('POST', '/api/payments', usd({ date: '2026-12-23' }))
  })

  it('AC-4: accepts a missing rate, then fills it in once', async () => {
    const [stored] = (await ok('POST', '/api/payments', usd({ rate: null }))).payments
    const path = `/api/payments/${stored!.id}/rate`
    const rate = (over = {}) => ({ date: '2026-12-18', currency: 'USD', rate: 45254200, ...over })
    expect((await ok('PUT', path, rate({ date: '2026-12-17' }))).payments[0]!.rate).toBeNull()
    expect(await refused('PUT', path, rate({ rate: 0 }))).toBe('invalid_rate')
    expect(await refused('PUT', path, rate({ rate: null }))).toBe('invalid_rate')
    expect((await ok('PUT', path, rate())).payments[0]!.rate).toBe(45254200)
    expect((await ok('PUT', path, rate({ rate: 50000000 }))).payments[0]!.rate).toBe(45254200)
  })

  it('AC-5: keeps the stored rate unless the date or currency changes', async () => {
    const [stored] = (await ok('POST', '/api/payments', usd())).payments
    const path = `/api/payments/${stored!.id}`
    const edited = async (over: object) => (await ok('PUT', path, usd(over))).payments[0]!
    expect(await edited({ amount: 200, note: 'x', rate: 50000000 })).toMatchObject({ amount: 200, note: 'x', rate: 45254200 })
    expect(await edited({ date: '2026-12-17', rate: 45000000 })).toMatchObject({ date: '2026-12-17', rate: 45000000 })
    expect(await edited({ date: '2026-12-17', currency: 'EUR', rate: null })).toMatchObject({ currency: 'EUR', rate: null })
    expect(await edited({ date: '2026-12-17', currency: 'UAH', rate: null })).toMatchObject({ currency: 'UAH', rate: null })
    expect((await ok('DELETE', path)).payments).toEqual([])
    expect(await refused('DELETE', path)).toBe('not_found')
  })
})

describe('opening total', () => {
  it('AC-10: refuses payments in covered quarters and covering quarters that have payments', async () => {
    const early = (await ok('POST', '/api/payments', usd({ date: '2026-09-30' }))).payments[0]!
    expect(await refused('PUT', '/api/years/2026/opening', opening)).toBe('opening_has_payments')
    await ok('PUT', '/api/years/2026/opening', { ...opening, throughQuarter: 2 })
    await ok('DELETE', `/api/payments/${early.id}`)
    await ok('PUT', '/api/years/2026/opening', opening)
    expect(await refused('POST', '/api/payments', usd({ date: '2026-09-30' }))).toBe('quarter_covered')
    const later = (await ok('POST', '/api/payments', usd({ date: '2026-10-01' }))).payments[0]!
    expect(await refused('PUT', `/api/payments/${later.id}`, usd({ date: '2026-09-30' }))).toBe('quarter_covered')
    expect(await refused('POST', '/api/quarters/2026/3/declare')).toBe('quarter_covered')
  })

  it('AC-10: works for any year, one to three quarters, once they have ended', async () => {
    await ok('PUT', '/api/years/2025/opening', { ...opening, throughQuarter: 1 })
    expect(await refused('PUT', '/api/years/2026/opening', { ...opening, throughQuarter: 4 })).toBe('invalid_quarter')
    expect(await refused('PUT', '/api/years/2027/opening', { ...opening, throughQuarter: 1 })).toBe('quarter_not_ended')
  })

  it('AC-10: cannot change while a quarter of the year is locked', async () => {
    setNow('2027-01-15T10:00:00Z')
    await ok('PUT', '/api/years/2026/opening', opening)
    await ok('POST', '/api/quarters/2026/4/declare')
    expect(await refused('PUT', '/api/years/2026/opening', opening)).toBe('year_locked')
    expect(await refused('DELETE', '/api/years/2026/opening')).toBe('year_locked')
    await ok('POST', '/api/quarters/2026/4/unlock')
    expect((await ok('DELETE', '/api/years/2026/opening')).openings).toEqual([])
  })
})

describe('declaring', () => {
  it('AC-11 and AC-12: locks, refuses changes, unlocks and keeps every snapshot', async () => {
    await ok('PUT', '/api/years/2026/opening', opening)
    const q4 = (await ok('POST', '/api/payments', usd())).payments[0]!
    expect(await refused('POST', '/api/quarters/2026/4/declare')).toBe('quarter_not_ended')
    setNow('2026-12-31T21:59:00Z')
    expect(await refused('POST', '/api/quarters/2026/4/declare')).toBe('quarter_not_ended')

    setNow('2027-01-15T10:00:00Z')
    const q1 = (await ok('POST', '/api/payments', usd({ date: '2027-01-05' }))).payments.find((p) => p.id !== q4.id)!
    const declared = await ok('POST', '/api/quarters/2026/4/declare')
    expect(declared.declarations).toMatchObject([
      { ytdIncome: 124_525_420, singleTax: 226_271, levy: 45_254, income: 4_525_420, unlockedAt: null },
    ])

    expect(await refused('POST', '/api/payments', usd())).toBe('quarter_locked')
    expect(await refused('PUT', `/api/payments/${q4.id}`, usd({ note: 'x' }))).toBe('quarter_locked')
    expect(await refused('PUT', `/api/payments/${q4.id}`, usd({ date: '2027-01-05' }))).toBe('quarter_locked')
    expect(await refused('PUT', `/api/payments/${q1.id}`, usd())).toBe('quarter_locked')
    expect(await refused('DELETE', `/api/payments/${q4.id}`)).toBe('quarter_locked')
    expect(await refused('POST', '/api/quarters/2026/4/declare')).toBe('quarter_locked')

    await ok('POST', '/api/quarters/2026/4/unlock')
    expect(await refused('POST', '/api/quarters/2026/4/unlock')).toBe('quarter_not_locked')
    await ok('POST', '/api/payments', usd({ currency: 'UAH', rate: null, amount: 2_250_000 }))
    const again = await ok('POST', '/api/quarters/2026/4/declare')
    expect(again.declarations.map((d) => [d.singleTax, d.levy, d.unlockedAt === null])).toEqual([
      [226_271, 45_254, false],
      [338_771, 67_754, true],
    ])
  })

  it('AC-4: refuses a quarter with a missing rate, also in an earlier quarter of the year', async () => {
    await ok('POST', '/api/payments', usd({ date: '2026-02-01', rate: null }))
    expect(await refused('POST', '/api/quarters/2026/1/declare')).toBe('rates_missing')
    expect(await refused('POST', '/api/quarters/2026/2/declare')).toBe('rates_missing')
    await ok('POST', '/api/quarters/2025/4/declare')
  })

  it('AC-9: refuses a year without settings until they are entered', async () => {
    setNow('2028-06-01T10:00:00Z')
    expect(await refused('POST', '/api/quarters/2028/1/declare')).toBe('settings_missing')
    await ok('PUT', '/api/years/2028/settings', { incomeLimit: 1_200_000_000, esvMonthly: 230_000 })
    await ok('POST', '/api/quarters/2028/1/declare')
    expect(await refused('PUT', '/api/years/2028/settings', { incomeLimit: 0, esvMonthly: 1 })).toBe('invalid_amount')
    expect(await refused('PUT', '/api/years/2024/settings', { incomeLimit: 1, esvMonthly: 1 })).toBe('invalid_year')
  })
})

describe('paid tracking', () => {
  it('AC-14 and AC-15: records and removes tax payments and changes ЄСВ for one quarter', async () => {
    await ok('PUT', '/api/quarters/2026/4/esv', { amount: 500_000 })
    const path = '/api/quarters/2026/4/tax-payments'
    const data = await ok('POST', path, { kind: 'esv', amount: 500_000, date: '2026-12-20' })
    const esv = viewQuarter(data, 2026, 4, '2026-12-22').taxes.esv
    expect([esv.amount, esv.paid, esv.owed]).toEqual([500_000, 500_000, 0])
    expect(await refused('POST', path, { kind: 'vat', amount: 1, date: '2026-12-20' })).toBe('invalid_request')
    expect(await refused('POST', path, { kind: 'esv', amount: 0, date: '2026-12-20' })).toBe('invalid_amount')
    expect(await refused('POST', path, { kind: 'esv', amount: 1, date: '2026-12-23' })).toBe('future_date')
    expect((await ok('DELETE', `/api/tax-payments/${data.taxPayments[0]!.id}`)).taxPayments).toEqual([])
    expect(await refused('POST', '/api/quarters/2026/5/tax-payments', {})).toBe('invalid_quarter')
  })

  it('refuses an opening total over quarters that have tax payments', async () => {
    await ok('POST', '/api/quarters/2026/2/tax-payments', { kind: 'levy', amount: 5, date: '2026-08-01' })
    expect(await refused('PUT', '/api/years/2026/opening', opening)).toBe('opening_has_tax_payments')
  })
})

it('answers unknown paths and malformed bodies with an error code', async () => {
  expect(await refused('GET', '/api/nothing')).toBe('not_found')
  expect(await refused('POST', '/api/payments')).toBe('invalid_request')
})
