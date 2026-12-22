import { Hono, type Context } from 'hono'
import { parseBackup, toBackup } from '../shared/backup'
import { kyivToday } from '../shared/dates'
import { AppError, type ErrorCode } from '../shared/errors'
import type { AppData, Payment } from '../shared/model'
import {
  checkIncomeEditable,
  checkOpening,
  checkOpeningChange,
  checkTaxPayment,
  checkUnlock,
  declaredFigures,
} from '../shared/rules'
import {
  readAmount,
  readObject,
  readOpening,
  readPaymentInput,
  readQuarter,
  readRate,
  readSettings,
  readTaxPayment,
  readYear,
} from '../shared/validate'
import type { Env } from './env'
import { privateResponse, requireOwner, requireSameOrigin } from './security'
import { change, loadData, replaceAll, save } from './store'

type Status = 400 | 403 | 404 | 409 | 500

const STATUS: Partial<Record<ErrorCode, Status>> = {
  access_denied: 403,
  access_not_configured: 403,
  wrong_origin: 403,
  not_found: 404,
  conflict: 409,
  quarter_locked: 409,
  quarter_not_locked: 409,
  quarter_covered: 409,
  quarter_not_ended: 409,
  rates_missing: 409,
  settings_missing: 409,
  opening_has_payments: 409,
  opening_has_tax_payments: 409,
  year_locked: 409,
  server_error: 500,
}

type AppContext = Context<{ Bindings: Env }>

async function readBody(c: AppContext): Promise<unknown> {
  try {
    return await c.req.json()
  } catch {
    throw new AppError('invalid_request')
  }
}

const yearParam = (c: AppContext) => readYear(Number(c.req.param('year')))
const quarterParam = (c: AppContext) => readQuarter(Number(c.req.param('quarter')))

function findPayment(data: AppData, id: string | undefined): Payment {
  const payment = data.payments.find((p) => p.id === id)
  if (!payment) throw new AppError('not_found')
  return payment
}

const app = new Hono<{ Bindings: Env }>()

app.use('/api/*', privateResponse, requireOwner, requireSameOrigin)

app.onError((error, c) => {
  const code = error instanceof AppError ? error.code : 'server_error'
  if (code === 'server_error') console.error(error)
  return c.json({ error: code }, STATUS[code] ?? 400)
})
app.notFound((c) => c.json({ error: 'not_found' }, 404))

app.get('/api/data', async (c) => c.json(await loadData(c.env.DB)))

app.post('/api/payments', async (c) => {
  const input = readPaymentInput(await readBody(c), kyivToday())
  const payment = { id: crypto.randomUUID(), ...input }
  const data = await change(c.env.DB, (current) => {
    checkIncomeEditable(current, payment.date)
    return [save(c.env.DB, 'payments', payment)]
  })
  return c.json(data, 201)
})

app.put('/api/payments/:id', async (c) => {
  const input = readPaymentInput(await readBody(c), kyivToday())
  const data = await change(c.env.DB, (current) => {
    const stored = findPayment(current, c.req.param('id'))
    checkIncomeEditable(current, stored.date, input.date)
    const isSameRate = stored.date === input.date && stored.currency === input.currency
    const rate = isSameRate && stored.rate !== null ? stored.rate : input.rate
    return [save(c.env.DB, 'payments', { ...input, id: stored.id, rate })]
  })
  return c.json(data)
})

/** Fills in a missing rate; the date and currency guard against a payment edited since the lookup began. */
app.put('/api/payments/:id/rate', async (c) => {
  const { date, currency, rate } = readObject(await readBody(c))
  const data = await change(c.env.DB, (current) => {
    const stored = findPayment(current, c.req.param('id'))
    if (stored.date !== date || stored.currency !== currency || stored.rate !== null) return []
    checkIncomeEditable(current, stored.date)
    const found = readRate(rate, stored.currency)
    if (found === null) throw new AppError('invalid_rate')
    return [save(c.env.DB, 'payments', { ...stored, rate: found })]
  })
  return c.json(data)
})

app.delete('/api/payments/:id', async (c) => {
  const data = await change(c.env.DB, (current) => {
    const stored = findPayment(current, c.req.param('id'))
    checkIncomeEditable(current, stored.date)
    return [c.env.DB.prepare('DELETE FROM payments WHERE id = ?').bind(stored.id)]
  })
  return c.json(data)
})

app.put('/api/years/:year/settings', async (c) => {
  const settings = readSettings(yearParam(c), await readBody(c))
  return c.json(await change(c.env.DB, () => [save(c.env.DB, 'yearSettings', settings)]))
})

app.put('/api/years/:year/opening', async (c) => {
  const opening = readOpening(yearParam(c), await readBody(c))
  const data = await change(c.env.DB, (current) => {
    checkOpening(current, opening, kyivToday())
    return [save(c.env.DB, 'openings', opening)]
  })
  return c.json(data)
})

app.delete('/api/years/:year/opening', async (c) => {
  const year = yearParam(c)
  const data = await change(c.env.DB, (current) => {
    checkOpeningChange(current, year)
    return [c.env.DB.prepare('DELETE FROM openings WHERE year = ?').bind(year)]
  })
  return c.json(data)
})

app.post('/api/quarters/:year/:quarter/declare', async (c) => {
  const ref = { year: yearParam(c), quarter: quarterParam(c) }
  const data = await change(c.env.DB, (current) => [
    save(c.env.DB, 'declarations', {
      id: crypto.randomUUID(),
      ...ref,
      declaredAt: new Date().toISOString(),
      unlockedAt: null,
      ...declaredFigures(current, ref.year, ref.quarter, kyivToday()),
    }),
  ])
  return c.json(data)
})

app.post('/api/quarters/:year/:quarter/unlock', async (c) => {
  const ref = { year: yearParam(c), quarter: quarterParam(c) }
  const data = await change(c.env.DB, (current) => {
    checkUnlock(current, ref.year, ref.quarter)
    return [
      c.env.DB.prepare(
        'UPDATE declarations SET unlocked_at = ? WHERE year = ? AND quarter = ? AND unlocked_at IS NULL',
      ).bind(new Date().toISOString(), ref.year, ref.quarter),
    ]
  })
  return c.json(data)
})

app.put('/api/quarters/:year/:quarter/esv', async (c) => {
  const record = {
    year: yearParam(c),
    quarter: quarterParam(c),
    amount: readAmount(readObject(await readBody(c)).amount, 0),
  }
  const data = await change(c.env.DB, (current) => {
    checkTaxPayment(current, record)
    return [save(c.env.DB, 'esvAmounts', record)]
  })
  return c.json(data)
})

app.post('/api/quarters/:year/:quarter/tax-payments', async (c) => {
  const input = readTaxPayment(yearParam(c), quarterParam(c), await readBody(c), kyivToday())
  const data = await change(c.env.DB, (current) => {
    checkTaxPayment(current, input)
    return [save(c.env.DB, 'taxPayments', { id: crypto.randomUUID(), ...input })]
  })
  return c.json(data, 201)
})

app.delete('/api/tax-payments/:id', async (c) => {
  const id = c.req.param('id')
  const data = await change(c.env.DB, (current) => {
    if (!current.taxPayments.some((t) => t.id === id)) throw new AppError('not_found')
    return [c.env.DB.prepare('DELETE FROM tax_payments WHERE id = ?').bind(id)]
  })
  return c.json(data)
})

app.get('/api/backup', async (c) => c.json(toBackup(await loadData(c.env.DB), new Date())))

app.post('/api/restore', async (c) => {
  const { data } = parseBackup(await readBody(c), kyivToday())
  return c.json(await replaceAll(c.env.DB, data))
})

export default app
