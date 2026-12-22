import { AppError } from '../shared/errors'
import type { AppData } from '../shared/model'

interface Table {
  name: string
  /** Record field → column. */
  columns: Record<string, string>
  order: string
}

const TABLES: Record<keyof AppData, Table> = {
  payments: {
    name: 'payments',
    columns: { id: 'id', date: 'date', currency: 'currency', amount: 'amount', rate: 'rate', note: 'note' },
    order: 'date, rowid',
  },
  yearSettings: {
    name: 'year_settings',
    columns: { year: 'year', incomeLimit: 'income_limit', esvMonthly: 'esv_monthly' },
    order: 'year',
  },
  openings: {
    name: 'openings',
    columns: { year: 'year', throughQuarter: 'through_quarter', income: 'income', singleTax: 'single_tax', levy: 'levy' },
    order: 'year',
  },
  declarations: {
    name: 'declarations',
    columns: {
      id: 'id',
      year: 'year',
      quarter: 'quarter',
      declaredAt: 'declared_at',
      unlockedAt: 'unlocked_at',
      incomeLimit: 'income_limit',
      ytdIncome: 'ytd_income',
      ytdSingleTax: 'ytd_single_tax',
      ytdLevy: 'ytd_levy',
      income: 'income',
      singleTax: 'single_tax',
      levy: 'levy',
    },
    order: 'declared_at, rowid',
  },
  esvAmounts: {
    name: 'esv_amounts',
    columns: { year: 'year', quarter: 'quarter', amount: 'amount' },
    order: 'year, quarter',
  },
  taxPayments: {
    name: 'tax_payments',
    columns: { id: 'id', year: 'year', quarter: 'quarter', kind: 'kind', amount: 'amount', date: 'date' },
    order: 'date, rowid',
  },
}

const KEYS = Object.keys(TABLES) as (keyof AppData)[]

/** Rows per restore statement: keeps each bound JSON text below D1's 2 MB limit. */
const RESTORE_CHUNK = 1000

async function load(db: D1Database): Promise<{ data: AppData; revision: number }> {
  const selects = KEYS.map((key) => {
    const { name, columns, order } = TABLES[key]
    const fields = Object.entries(columns).map(([field, column]) => `${column} AS ${field}`)
    return db.prepare(`SELECT ${fields.join(', ')} FROM ${name} ORDER BY ${order}`)
  })
  const results = await db.batch([...selects, db.prepare('SELECT revision FROM meta')])
  const meta = results[KEYS.length]!.results[0] as { revision: number }
  const data = Object.fromEntries(KEYS.map((key, i) => [key, results[i]!.results])) as unknown as AppData
  return { data, revision: meta.revision }
}

export const loadData = async (db: D1Database): Promise<AppData> => (await load(db)).data

export function save<K extends keyof AppData>(db: D1Database, key: K, record: AppData[K][number]): D1PreparedStatement {
  const { name, columns } = TABLES[key]
  const names = Object.values(columns)
  const keyColumns = key === 'esvAmounts' ? 'year, quarter' : names[0]
  const updates = names.map((column) => `${column} = excluded.${column}`)
  return db
    .prepare(
      `INSERT INTO ${name} (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})
       ON CONFLICT (${keyColumns}) DO UPDATE SET ${updates.join(', ')}`,
    )
    .bind(...Object.keys(columns).map((field) => (record as unknown as Record<string, unknown>)[field]))
}

const ATTEMPTS = 3

/**
 * Applies statements decided from the current data, atomically. The revision check aborts the whole batch if anything
 * changed since the data was read, so a rule checked in code cannot be bypassed by a concurrent request.
 */
export async function change(
  db: D1Database,
  decide: (data: AppData) => D1PreparedStatement[],
): Promise<AppData> {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    const { data, revision } = await load(db)
    const statements = decide(data)
    // Leaving out ELSE makes the value NULL, which the NOT NULL column refuses.
    const guard = db.prepare('UPDATE meta SET revision = CASE WHEN revision = ? THEN revision + 1 END').bind(revision)
    try {
      await db.batch([guard, ...statements])
      return await loadData(db)
    } catch (error) {
      if (!String(error).includes('meta.revision')) throw error
    }
  }
  throw new AppError('conflict')
}

export async function replaceAll(db: D1Database, data: AppData): Promise<AppData> {
  const statements = [db.prepare('UPDATE meta SET revision = revision + 1')]
  for (const key of KEYS) {
    const { name, columns } = TABLES[key]
    const fields = Object.keys(columns).map((field) => `value ->> '${field}'`)
    statements.push(db.prepare(`DELETE FROM ${name}`))
    for (let start = 0; start < data[key].length; start += RESTORE_CHUNK) {
      const rows = data[key].slice(start, start + RESTORE_CHUNK)
      statements.push(
        db
          .prepare(
            `INSERT INTO ${name} (${Object.values(columns).join(', ')})
             SELECT ${fields.join(', ')} FROM json_each(?) ORDER BY key`,
          )
          .bind(JSON.stringify(rows)),
      )
    }
  }
  await db.batch(statements)
  return loadData(db)
}
