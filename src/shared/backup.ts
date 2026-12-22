import { kyivToday, quarterEnd, quarterOf } from './dates'
import { AppError } from './errors'
import { isCovered, isRateMissing, settingsOf, viewQuarter } from './ledger'
import type { AppData, Declaration, EsvAmount } from './model'
import {
  readAmount,
  readLimit,
  readObject,
  readOpening,
  readPaymentInput,
  readQuarter,
  readSettings,
  readSignedTotal,
  readTaxPayment,
  readTotal,
  readYear,
  type Fields,
} from './validate'

const FORMAT = 'helnet-backup'
const VERSION = 1
/** Keeps a restore inside the D1 free plan's 50 queries per request; see the restore in the Worker's store. */
export const MAX_RECORDS = 10_000

export interface Backup {
  format: typeof FORMAT
  version: typeof VERSION
  exportedAt: string
  data: AppData
}

export const toBackup = (data: AppData, now: Date): Backup => ({
  format: FORMAT,
  version: VERSION,
  exportedAt: now.toISOString(),
  data,
})

const fail = (): never => {
  throw new AppError('invalid_backup')
}

const readId = (value: unknown): string =>
  typeof value === 'string' && /^[\w-]{1,64}$/.test(value) ? value : fail()

function readTimestamp(value: unknown): string {
  const date = typeof value === 'string' ? new Date(value) : null
  return date && !Number.isNaN(date.getTime()) && date.toISOString() === value ? value : fail()
}

function readList<T>(value: unknown, read: (fields: Fields) => T, keyOf: (item: T) => string): T[] {
  if (!Array.isArray(value) || value.length > MAX_RECORDS) return fail()
  const items = value.map((item) => read(readObject(item)))
  return new Set(items.map(keyOf)).size === items.length ? items : fail()
}

const readDeclaration = (fields: Fields): Declaration => ({
  id: readId(fields.id),
  year: readYear(fields.year),
  quarter: readQuarter(fields.quarter),
  declaredAt: readTimestamp(fields.declaredAt),
  unlockedAt: fields.unlockedAt === null ? null : readTimestamp(fields.unlockedAt),
  incomeLimit: readLimit(fields.incomeLimit),
  ytdIncome: readTotal(fields.ytdIncome),
  ytdSingleTax: readTotal(fields.ytdSingleTax),
  ytdLevy: readTotal(fields.ytdLevy),
  income: readTotal(fields.income),
  singleTax: readSignedTotal(fields.singleTax),
  levy: readSignedTotal(fields.levy),
})

const readEsvAmount = (fields: Fields): EsvAmount => ({
  year: readYear(fields.year),
  quarter: readQuarter(fields.quarter),
  amount: readAmount(fields.amount, 0),
})

const byId = (item: { id: string }) => item.id
const byQuarter = (item: { year: number; quarter: number }) => `${item.year}-${item.quarter}`
const byYear = (item: { year: number }) => String(item.year)

/** The same rules the API enforces one change at a time must hold for the file as a whole. */
function checkConsistency(data: AppData, today: string): void {
  if (data.openings.some((o) => quarterEnd(o.year, o.throughQuarter) >= today)) fail()
  if (data.payments.some((p) => isCovered(data, quarterOf(p.date).year, quarterOf(p.date).quarter))) fail()
  if (data.taxPayments.some((t) => isCovered(data, t.year, t.quarter))) fail()
  for (const { year, quarter, declaredAt, unlockedAt } of data.declarations) {
    const declaredOn = kyivToday(new Date(declaredAt))
    if (declaredOn > today || quarterEnd(year, quarter) >= declaredOn || !settingsOf(data, year)) fail()
    if (unlockedAt !== null && (unlockedAt < declaredAt || kyivToday(new Date(unlockedAt)) > today)) fail()
  }
  const locked = data.declarations.filter((d) => d.unlockedAt === null)
  if (new Set(locked.map(byQuarter)).size !== locked.length) fail()
  for (const { year, quarter } of locked) {
    const view = viewQuarter(data, year, quarter, today)
    // view.locked looks at the newest declaration only, so this also refuses a lock below a newer, unlocked one.
    if (view.covered || !view.locked || view.payments.some(isRateMissing)) fail()
  }
}

/** Returns only validated fields; anything else in the file is dropped. */
export function parseBackup(file: unknown, today: string): Backup {
  try {
    const { format, version, exportedAt, data: content } = readObject(file)
    if (format !== FORMAT) return fail()
    if (version !== VERSION) throw new AppError('unsupported_backup')
    const lists = readObject(content)
    const data: AppData = {
      payments: readList(lists.payments, (f) => ({ id: readId(f.id), ...readPaymentInput(f, today) }), byId),
      yearSettings: readList(lists.yearSettings, (f) => readSettings(f.year, f), byYear),
      openings: readList(lists.openings, (f) => readOpening(f.year, f), byYear),
      declarations: readList(lists.declarations, readDeclaration, byId),
      esvAmounts: readList(lists.esvAmounts, readEsvAmount, byQuarter),
      taxPayments: readList(
        lists.taxPayments,
        (f) => ({ id: readId(f.id), ...readTaxPayment(f.year, f.quarter, f, today) }),
        byId,
      ),
    }
    checkConsistency(data, today)
    return { format, version, exportedAt: readTimestamp(exportedAt), data }
  } catch (error) {
    if (error instanceof AppError && error.code !== 'unsupported_backup') throw new AppError('invalid_backup')
    throw error
  }
}
