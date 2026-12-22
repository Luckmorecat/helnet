import { afterEach, expect, it, vi } from 'vitest'
import { fillMissingRates } from '../../src/ui/rates'
import { data, payment } from '../shared/build'

afterEach(() => vi.unstubAllGlobals())

it('AC-4: fills in the other rates when a payment was deleted during the lookup', async () => {
  const state = data({
    payments: [payment({ id: 'gone', rate: null }), payment({ id: 'kept', date: '2026-12-17', rate: null })],
  })
  const asked: string[] = []
  vi.stubGlobal('fetch', async (url: string) => {
    if (url.startsWith('https://bank.gov.ua/')) {
      const day = url.match(/date=(\d{4})(\d\d)(\d\d)/)!
      return Response.json([{ cc: 'USD', rate: 45.2542, exchangedate: `${day[3]}.${day[2]}.${day[1]}` }])
    }
    asked.push(url)
    return url.includes('gone') ? Response.json({ error: 'not_found' }, { status: 404 }) : Response.json(data())
  })
  expect(await fillMissingRates(state)).toEqual(data())
  expect(asked).toEqual(['/api/payments/gone/rate', '/api/payments/kept/rate'])
})
