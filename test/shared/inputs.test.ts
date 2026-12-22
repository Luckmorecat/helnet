import { describe, expect, it } from 'vitest'
import { AppError } from '../../src/shared/errors'
import { parseNbuRate, nbuUrl } from '../../src/shared/nbu'
import { parseBackup, toBackup } from '../../src/shared/backup'
import { readPaymentInput } from '../../src/shared/validate'
import { data, declare, opening2026, payment, uah } from './build'

const TODAY = '2026-12-22'

const codeOf = (run: () => unknown) => {
  try {
    run()
  } catch (error) {
    if (error instanceof AppError) return error.code
    throw error
  }
  return 'accepted'
}

describe('NBU response', () => {
  const answer = (over = {}) => [
    { r030: 840, txt: 'Долар США', rate: 45.2542, cc: 'USD', exchangedate: '18.12.2026', special: 'N', ...over },
  ]
  it('asks for one currency and date', () => {
    expect(nbuUrl('USD', '2026-12-18')).toBe(
      'https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?valcode=USD&date=20261218&json',
    )
  })
  it('reads the rate for the requested date', () => {
    expect(parseNbuRate(answer(), 'USD', '2026-12-18')).toBe(45254200)
  })
  it('AC-4: treats anything else as no rate', () => {
    expect(parseNbuRate([], 'USD', '2026-12-18')).toBeNull()
    expect(parseNbuRate(answer({ exchangedate: '17.12.2026' }), 'USD', '2026-12-18')).toBeNull()
    expect(parseNbuRate(answer({ cc: 'EUR' }), 'USD', '2026-12-18')).toBeNull()
    expect(parseNbuRate(answer({ rate: 0 }), 'USD', '2026-12-18')).toBeNull()
    expect(parseNbuRate(answer({ rate: 5000 }), 'USD', '2026-12-18')).toBeNull()
    expect(parseNbuRate({ message: 'error' }, 'USD', '2026-12-18')).toBeNull()
    expect(parseNbuRate(null, 'USD', '2026-12-18')).toBeNull()
  })
})

describe('AC-3: payment input', () => {
  const valid = { date: '2026-12-18', currency: 'USD', amount: 100000, rate: 45254200, note: ' Invoice 7 ' }
  const code = (over: object) => codeOf(() => readPaymentInput({ ...valid, ...over }, TODAY))
  it('accepts and trims a valid payment', () => {
    expect(readPaymentInput(valid, TODAY)).toEqual({ ...valid, note: 'Invoice 7' })
    expect(code({ date: TODAY })).toBe('accepted')
    expect(code({ date: '2025-01-01' })).toBe('accepted')
    expect(code({ rate: null })).toBe('accepted')
    expect(code({ currency: 'UAH', rate: null })).toBe('accepted')
  })
  it.each([
    [{ date: '2026-12-23' }, 'future_date'],
    [{ date: '2024-12-31' }, 'date_too_early'],
    [{ date: '2026-02-30' }, 'invalid_date'],
    [{ amount: 0 }, 'invalid_amount'],
    [{ amount: -1 }, 'invalid_amount'],
    [{ amount: 1.5 }, 'invalid_amount'],
    [{ amount: '100' }, 'invalid_amount'],
    [{ amount: 10_000_000_001 }, 'invalid_amount'],
    [{ currency: 'GBP' }, 'invalid_currency'],
    [{ rate: 0 }, 'invalid_rate'],
    [{ rate: 45.2 }, 'invalid_rate'],
    [{ rate: undefined }, 'invalid_rate'],
    [{ currency: 'UAH' }, 'invalid_rate'],
    [{ note: 'x'.repeat(201) }, 'invalid_note'],
    [{ note: 5 }, 'invalid_note'],
  ])('refuses %j', (over, expected) => expect(code(over)).toBe(expected))
  it('refuses a body that is not an object', () => {
    for (const body of [null, [], 'x']) expect(codeOf(() => readPaymentInput(body, TODAY))).toBe('invalid_request')
  })
})

describe('AC-20: backup file', () => {
  const full = () => {
    const state = data({
      openings: [opening2026()],
      payments: [payment({ note: 'Рахунок №7' }), uah('2025-11-03', 5_00), payment({ rate: null })],
      yearSettings: [{ year: 2028, incomeLimit: 1_200_000_000, esvMonthly: 230_000 }],
      esvAmounts: [{ year: 2026, quarter: 4, amount: 0 }],
      taxPayments: [{ id: 't1', year: 2025, quarter: 4, kind: 'esv', amount: 528_000, date: '2026-01-15' }],
    })
    return declare(state, 2025, 4, TODAY)
  }
  const file = () => JSON.parse(JSON.stringify(toBackup(full(), new Date('2026-12-22T10:00:00Z'))))
  const code = (change: (backup: ReturnType<typeof file>) => void) => {
    const backup = file()
    change(backup)
    return codeOf(() => parseBackup(backup, TODAY))
  }

  it('reads back what it wrote', () => {
    const state = full()
    const written = toBackup(state, new Date('2026-12-22T10:00:00Z'))
    expect(parseBackup(JSON.parse(JSON.stringify(written)), TODAY)).toEqual(written)
    expect(file()).toMatchObject({ format: 'helnet-backup', version: 1, exportedAt: '2026-12-22T10:00:00.000Z' })
  })
  it('refuses unknown formats and versions', () => {
    expect(code((b) => (b.version = 2))).toBe('unsupported_backup')
    expect(code((b) => (b.format = 'other'))).toBe('invalid_backup')
    expect(codeOf(() => parseBackup([], TODAY))).toBe('invalid_backup')
    expect(codeOf(() => parseBackup(null, TODAY))).toBe('invalid_backup')
  })
  it('refuses a file whose own date cannot be shown', () => {
    for (const exportedAt of ['21.01.2027', '', null, undefined, 5, '2026-12-22']) {
      expect(code((b) => (b.exportedAt = exportedAt))).toBe('invalid_backup')
    }
  })
  it('refuses declarations that the app could not have made', () => {
    const change = (over: object) => code((b) => Object.assign(b.data.declarations[0], over))
    expect(change({})).toBe('accepted')
    expect(change({ year: 2026, quarter: 4 })).toBe('invalid_backup')
    expect(change({ year: 2026, quarter: 4, unlockedAt: '2026-12-22T11:00:00.000Z' })).toBe('invalid_backup')
    expect(change({ declaredAt: '2025-12-31T10:00:00.000Z' })).toBe('invalid_backup')
    expect(change({ declaredAt: '2027-01-05T10:00:00.000Z' })).toBe('invalid_backup')
    expect(change({ unlockedAt: '2027-01-05T10:00:00.000Z' })).toBe('invalid_backup')
    expect(change({ unlockedAt: '2026-12-21T10:00:00.000Z' })).toBe('invalid_backup')
    expect(change({ incomeLimit: 0 })).toBe('invalid_backup')
    const withNewer = (unlockedAt: string | null) =>
      code((b) => {
        const [locked] = b.data.declarations
        b.data.declarations.push({ ...locked, id: 'newer', declaredAt: '2026-12-22T12:00:00.000Z', unlockedAt })
        if (unlockedAt === null) locked.unlockedAt = '2026-12-22T11:00:00.000Z'
      })
    expect(withNewer(null)).toBe('accepted')
    expect(withNewer('2026-12-22T13:00:00.000Z')).toBe('invalid_backup')
  })
  it('refuses a declaration of a year whose settings are missing', () => {
    const state = data({ yearSettings: [{ year: 2028, incomeLimit: 1_200_000_000, esvMonthly: 230_000 }] })
    const backup = toBackup(declare(state, 2028, 1, '2028-06-01'), new Date('2028-06-01T10:00:00Z'))
    expect(codeOf(() => parseBackup(backup, '2028-06-01'))).toBe('accepted')
    backup.data.yearSettings = []
    expect(codeOf(() => parseBackup(backup, '2028-06-01'))).toBe('invalid_backup')
  })
  it('refuses a file with any invalid or contradictory record', () => {
    expect(code((b) => (b.data.payments[0].amount = -1))).toBe('invalid_backup')
    expect(code((b) => delete b.data.taxPayments)).toBe('invalid_backup')
    expect(code((b) => (b.data.payments[1].id = b.data.payments[0].id))).toBe('invalid_backup')
    expect(code((b) => b.data.yearSettings.push(b.data.yearSettings[0]))).toBe('invalid_backup')
    expect(code((b) => (b.data.payments[0].date = '2026-08-01'))).toBe('invalid_backup')
    expect(code((b) => b.data.declarations.push({ ...b.data.declarations[0], id: 'second' }))).toBe('invalid_backup')
    expect(code((b) => (b.data.declarations[0].quarter = 5))).toBe('invalid_backup')
    expect(code((b) => (b.data.declarations[0].singleTax = 0.5))).toBe('invalid_backup')
    expect(
      code((b) => b.data.payments.push({ id: 'x', date: '2025-12-01', currency: 'USD', amount: 1, rate: null, note: '' })),
    ).toBe('invalid_backup')
  })
})
