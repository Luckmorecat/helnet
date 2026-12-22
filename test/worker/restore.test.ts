import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppData, Payment } from '../../src/shared/model'
import { change, save } from '../../src/worker/store'
import { ok, opening, refused, send, setNow, usd } from './client'

beforeEach(() => void setNow('2027-01-15T10:00:00Z'))

async function fill(): Promise<AppData> {
  await ok('PUT', '/api/years/2026/opening', opening)
  await ok('POST', '/api/payments', usd({ note: `Оплата "7"; it's\\ fine` }))
  await ok('POST', '/api/payments', usd({ date: '2027-01-02', rate: null }))
  await ok('PUT', '/api/years/2028/settings', { incomeLimit: 1_200_000_000, esvMonthly: 230_000 })
  await ok('PUT', '/api/quarters/2026/4/esv', { amount: 0 })
  await ok('POST', '/api/quarters/2026/4/tax-payments', { kind: 'levy', amount: 5, date: '2027-01-10' })
  await ok('POST', '/api/quarters/2026/4/declare')
  setNow('2027-01-15T10:01:00Z')
  await ok('POST', '/api/quarters/2026/4/unlock')
  return ok('POST', '/api/quarters/2026/4/declare')
}

const backup = async () => (await send('GET', '/api/backup')).json<{ version: number; data: AppData }>()

describe('AC-20: restore', () => {
  it('reproduces the same data over an existing database', async () => {
    const original = await fill()
    const file = await backup()
    expect(file.data).toEqual(original)
    await ok('POST', '/api/payments', usd({ date: '2027-01-03' }))
    expect(await ok('POST', '/api/restore', file)).toEqual(original)
    expect(await ok('GET', '/api/data')).toEqual(original)
  })

  it('leaves data untouched when the file is invalid', async () => {
    const original = await fill()
    const file = await backup()
    file.data.payments[1]!.amount = -1
    expect(await refused('POST', '/api/restore', file)).toBe('invalid_backup')
    expect(await refused('POST', '/api/restore', { ...file, version: 9 })).toBe('unsupported_backup')
    expect(await ok('GET', '/api/data')).toEqual(original)
  })

  it('refuses a locked quarter that has not ended and a file without a valid date', async () => {
    const original = await fill()
    const file = await backup()
    const early = { ...file.data.declarations.at(-1)!, id: 'early', year: 2027, quarter: 1 as const }
    const withEarly = { ...file, data: { ...file.data, declarations: [...file.data.declarations, early] } }
    expect(await refused('POST', '/api/restore', withEarly)).toBe('invalid_backup')
    expect(await refused('POST', '/api/restore', { ...file, exportedAt: '21.01.2027' })).toBe('invalid_backup')
    expect(await ok('GET', '/api/data')).toEqual(original)
  })

  it('leaves data untouched when the database fails midway', async () => {
    const original = await fill()
    const file = await backup()
    await env.DB.exec(`CREATE TRIGGER fail_restore BEFORE INSERT ON tax_payments BEGIN SELECT RAISE(ABORT, 'disk'); END`)
    vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      expect(await refused('POST', '/api/restore', file)).toBe('server_error')
    } finally {
      await env.DB.exec('DROP TRIGGER fail_restore')
    }
    expect(await ok('GET', '/api/data')).toEqual(original)
  })

  it.each([2_000, 10_000])('restores %i payments within 50 queries and 2 MB per statement', async (count) => {
    const file = await backup()
    file.data.payments = Array.from(
      { length: count },
      (_, i): Payment => ({ ...usd({ note: `Оплата ${i} `.repeat(10).trim() }), id: `p-${i}` }) as Payment,
    )
    const statements: { size: number }[] = []
    const prepare = env.DB.prepare.bind(env.DB)
    vi.spyOn(env.DB, 'prepare').mockImplementation((sql) => {
      const statement = prepare(sql)
      const entry = { size: 0 }
      statements.push(entry)
      const bind = statement.bind.bind(statement)
      statement.bind = (...values: unknown[]) => {
        entry.size = Math.max(...values.map((v) => new TextEncoder().encode(String(v)).length))
        expect(values.length).toBeLessThanOrEqual(100)
        return bind(...values)
      }
      return statement
    })
    const restored = await ok('POST', '/api/restore', file)
    expect(statements.length).toBeLessThanOrEqual(50)
    expect(Math.max(...statements.map((s) => s.size))).toBeLessThan(2_000_000)
    expect(restored.payments).toEqual(file.data.payments)
  })
})

describe('concurrent changes', () => {
  const payment = { ...usd(), id: 'a' } as Payment

  const interfereAfterLoads = (times: number) => {
    const original = env.DB.batch.bind(env.DB)
    vi.spyOn(env.DB, 'batch').mockImplementation(async (statements) => {
      const result = await original(statements)
      if (times-- > 0) await env.DB.prepare('UPDATE meta SET revision = revision + 1').run()
      return result as never
    })
  }

  it('decides again when the data changed in between', async () => {
    interfereAfterLoads(1)
    const decide = vi.fn(() => [save(env.DB, 'payments', payment)])
    expect((await change(env.DB, decide)).payments).toHaveLength(1)
    expect(decide).toHaveBeenCalledTimes(2)
  })

  it('refuses rather than overwrites when it keeps changing', async () => {
    interfereAfterLoads(Infinity)
    await expect(change(env.DB, () => [save(env.DB, 'payments', payment)])).rejects.toThrow('conflict')
    vi.restoreAllMocks()
    expect((await ok('GET', '/api/data')).payments).toEqual([])
  })
})
