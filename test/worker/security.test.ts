import { exportJWK, generateKeyPair, SignJWT } from 'jose'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Env } from '../../src/worker/env'
import { ORIGIN, send, usd } from './client'

const TEAM = 'https://team.example.com'
const configured: Partial<Env> = {
  LOCAL_DEV_WITHOUT_ACCESS: undefined,
  ACCESS_TEAM_DOMAIN: 'team.example.com',
  ACCESS_AUD: 'app-audience',
  OWNER_EMAIL: 'owner@example.com',
}

type Keys = Awaited<ReturnType<typeof generateKeyPair>>
let keys: Keys
let otherKeys: Keys

beforeAll(async () => {
  keys = await generateKeyPair('RS256')
  otherKeys = await generateKeyPair('RS256')
})

beforeEach(async () => {
  const jwk = { ...(await exportJWK(keys.publicKey)), kid: 'k1', alg: 'RS256', use: 'sig' }
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    expect(String(input instanceof Request ? input.url : input)).toBe(`${TEAM}/cdn-cgi/access/certs`)
    return Response.json({ keys: [jwk] })
  })
})

interface TokenOptions {
  email?: string | null
  issuer?: string
  audience?: string
  expires?: string | null
  key?: CryptoKey
}

function token({ email = 'owner@example.com', issuer = TEAM, audience = 'app-audience', expires = '1h', key }: TokenOptions = {}) {
  const jwt = new SignJWT(email === null ? {} : { email })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer(issuer)
    .setAudience([audience])
    .setIssuedAt()
  if (expires) jwt.setExpirationTime(expires)
  return jwt.sign(key ?? keys.privateKey)
}

const read = (jwt?: string, over: Partial<Env> = {}) =>
  send('GET', '/api/data', undefined, jwt ? { 'Cf-Access-Jwt-Assertion': jwt } : {}, { ...configured, ...over })

describe('AC-21: only the owner', () => {
  it('lets the owner in, whatever the letter case of the email', async () => {
    expect((await read(await token())).status).toBe(200)
    expect((await read(await token({ email: 'Owner@Example.com' }))).status).toBe(200)
  })

  it('refuses anything but a valid token of the owner', async () => {
    const cases: Record<string, string | undefined> = {
      'no token': undefined,
      garbage: 'not.a.jwt',
      'another email': await token({ email: 'other@example.com' }),
      'no email': await token({ email: null }),
      'another issuer': await token({ issuer: 'https://evil.example.com' }),
      'another application': await token({ audience: 'other' }),
      expired: await token({ expires: '-1m' }),
      'no expiry': await token({ expires: null }),
      'another key': await token({ key: otherKeys.privateKey }),
      unsigned: `${btoa('{"alg":"none"}')}.${btoa('{"email":"owner@example.com"}')}.`.replaceAll('=', ''),
    }
    for (const [name, jwt] of Object.entries(cases)) {
      const response = await read(jwt)
      expect(response.status, name).toBe(403)
      expect(await response.json()).toEqual({ error: 'access_denied' })
    }
  })

  it('protects every method and path under /api', async () => {
    for (const [method, path] of [
      ['POST', '/api/payments'],
      ['GET', '/api/backup'],
      ['POST', '/api/restore'],
      ['DELETE', '/api/payments/x'],
      ['GET', '/api/nothing'],
    ] as const) {
      expect((await send(method, path, undefined, {}, configured)).status, path).toBe(403)
    }
  })

  it('refuses everything when any setting is missing', async () => {
    const jwt = await token()
    for (const key of ['ACCESS_TEAM_DOMAIN', 'ACCESS_AUD', 'OWNER_EMAIL'] as const) {
      for (const value of [undefined, '', ' ']) {
        const response = await read(jwt, { [key]: value })
        expect(response.status).toBe(403)
        expect(await response.json()).toEqual({ error: 'access_not_configured' })
      }
    }
  })

  it('honours the local development flag only on localhost and only when it is "true"', async () => {
    const { default: app } = await import('../../src/worker/index')
    const { env } = await import('cloudflare:workers')
    const status = async (url: string, flag?: string) =>
      (await app.request(url, {}, { DB: env.DB, LOCAL_DEV_WITHOUT_ACCESS: flag })).status
    expect(await status('http://localhost:5173/api/data', 'true')).toBe(200)
    expect(await status('http://localhost:5173/api/data', 'false')).toBe(403)
    expect(await status('http://localhost:5173/api/data')).toBe(403)
    expect(await status('https://helnet.example.workers.dev/api/data', 'true')).toBe(403)
  })
})

describe('AC-22: browser protections', () => {
  it('refuses changes from another origin or without one', async () => {
    for (const origin of ['https://evil.example.com', 'null', '']) {
      const response = await send('POST', '/api/payments', usd({ date: '2026-01-05' }), { Origin: origin })
      expect(response.status).toBe(403)
      expect(await response.json()).toEqual({ error: 'wrong_origin' })
    }
    expect((await send('POST', '/api/payments', usd({ date: '2026-01-05' }), { Origin: ORIGIN })).status).toBe(201)
  })

  it('marks data and errors as not cacheable', async () => {
    for (const response of [await send('GET', '/api/data'), await send('GET', '/api/backup'), await read()]) {
      expect(response.headers.get('Cache-Control')).toBe('private, no-store')
    }
  })
})
