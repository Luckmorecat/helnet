import { AppError } from '../shared/errors'
import { isRateMissing } from '../shared/ledger'
import type { AppData, Currency } from '../shared/model'
import { nbuUrl, parseNbuRate, type ForeignCurrency } from '../shared/nbu'
import { api } from './api'

const TIMEOUT_MS = 8000

const lookups = new Map<string, Promise<number | null>>()

async function requestRate(currency: ForeignCurrency, date: string): Promise<number | null> {
  try {
    const response = await fetch(nbuUrl(currency, date), {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      credentials: 'omit',
    })
    return response.ok ? parseNbuRate(await response.json(), currency, date) : null
  } catch {
    return null
  }
}

/** Resolves to null when there is no usable rate. Found rates are remembered, failures are asked again. */
export function lookUpRate(currency: Currency, date: string): Promise<number | null> {
  if (currency === 'UAH') return Promise.resolve(null)
  const key = `${currency} ${date}`
  const known = lookups.get(key)
  if (known) return known
  const lookup = requestRate(currency, date).then((rate) => {
    if (rate === null) lookups.delete(key)
    return rate
  })
  lookups.set(key, lookup)
  return lookup
}

/** Between the lookup and the answer the user may have deleted the payment or changed its quarter. */
const isOutdated = (error: unknown) =>
  error instanceof AppError && ['not_found', 'quarter_covered', 'quarter_locked'].includes(error.code)

/** Fills in missing rates one by one; returns the newest data, or null when nothing could be filled in. */
export async function fillMissingRates(data: AppData): Promise<AppData | null> {
  const missing = data.payments.filter(isRateMissing)
  const rates = await Promise.all(missing.map((p) => lookUpRate(p.currency, p.date)))
  let latest: AppData | null = null
  for (const [i, payment] of missing.entries()) {
    const rate = rates[i]
    if (!rate) continue
    try {
      latest = await api.setRate(payment, rate)
    } catch (error) {
      if (!isOutdated(error)) throw error
    }
  }
  return latest
}
