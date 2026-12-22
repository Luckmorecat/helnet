import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unit', environment: 'node', include: ['test/shared/**/*.test.ts', 'test/ui/**/*.test.ts'] } },
      {
        plugins: [
          cloudflareTest(async () => ({
            main: './src/worker/index.ts',
            miniflare: {
              compatibilityDate: '2026-08-01',
              d1Databases: ['DB'],
              bindings: { TEST_MIGRATIONS: await readD1Migrations('./migrations') },
            },
          })),
        ],
        test: { name: 'worker', include: ['test/worker/**/*.test.ts'], setupFiles: ['./test/worker/setup.ts'] },
      },
    ],
  },
})
