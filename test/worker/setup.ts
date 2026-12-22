import { applyD1Migrations, type D1Migration } from 'cloudflare:test'
import { env } from 'cloudflare:workers'
import { afterEach, beforeEach, vi } from 'vitest'

declare global {
  namespace Cloudflare {
    interface Env {
      DB: D1Database
      TEST_MIGRATIONS: D1Migration[]
    }
  }
}

const TABLES = ['payments', 'year_settings', 'openings', 'declarations', 'esv_amounts', 'tax_payments']

beforeEach(async () => {
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS)
  await env.DB.batch(TABLES.map((name) => env.DB.prepare(`DELETE FROM ${name}`)))
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})
