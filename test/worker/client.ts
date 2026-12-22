import { env } from 'cloudflare:workers'
import { expect, vi } from 'vitest'
import type { AppData } from '../../src/shared/model'
import type { Env } from '../../src/worker/env'
import app from '../../src/worker/index'

export const ORIGIN = 'http://localhost'

export const setNow = (iso: string) => vi.useFakeTimers({ toFake: ['Date'], now: new Date(iso) })

export function send(method: string, path: string, body?: unknown, headers: Record<string, string> = {}, over: Partial<Env> = {}) {
  return app.request(
    `${ORIGIN}${path}`,
    {
      method,
      headers: { Origin: ORIGIN, 'Content-Type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    { DB: env.DB, LOCAL_DEV_WITHOUT_ACCESS: 'true', ...over },
  )
}

export async function ok(method: string, path: string, body?: unknown): Promise<AppData> {
  const response = await send(method, path, body)
  const content = await response.json<AppData>()
  expect(response.ok, JSON.stringify(content)).toBe(true)
  return content
}

export async function refused(method: string, path: string, body?: unknown): Promise<string> {
  const response = await send(method, path, body)
  expect(response.ok).toBe(false)
  return (await response.json<{ error: string }>()).error
}

export const usd = (over: object = {}) => ({
  date: '2026-12-18',
  currency: 'USD',
  amount: 100000,
  rate: 45254200,
  note: '',
  ...over,
})

export const opening = { throughQuarter: 3, income: 120_000_000, singleTax: 6_000_000, levy: 1_200_000 }
