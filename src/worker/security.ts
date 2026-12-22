import type { MiddlewareHandler } from 'hono'
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose'
import { AppError } from '../shared/errors'
import type { Env } from './env'

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]']

const keySets = new Map<string, JWTVerifyGetKey>()

function keysOf(issuer: string): JWTVerifyGetKey {
  let keys = keySets.get(issuer)
  if (!keys) {
    keys = createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`))
    keySets.set(issuer, keys)
  }
  return keys
}

const normalizeEmail = (email: string) => email.trim().toLowerCase()

async function isOwner(token: string, issuer: string, audience: string, owner: string): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, keysOf(issuer), {
      issuer,
      audience,
      algorithms: ['RS256'],
      requiredClaims: ['exp', 'email'],
    })
    return typeof payload.email === 'string' && normalizeEmail(payload.email) === normalizeEmail(owner)
  } catch {
    return false
  }
}

export const requireOwner: MiddlewareHandler<{ Bindings: Env }> = async (c, next) => {
  const { ACCESS_TEAM_DOMAIN, ACCESS_AUD, OWNER_EMAIL, LOCAL_DEV_WITHOUT_ACCESS } = c.env
  const isLocalDev = LOCAL_DEV_WITHOUT_ACCESS === 'true' && LOCAL_HOSTS.includes(new URL(c.req.url).hostname)
  if (!isLocalDev) {
    const team = ACCESS_TEAM_DOMAIN?.trim().replace(/^https:\/\//, '').replace(/\/+$/, '')
    if (!team || !ACCESS_AUD?.trim() || !OWNER_EMAIL?.trim()) throw new AppError('access_not_configured')
    const token = c.req.header('Cf-Access-Jwt-Assertion')
    if (!token || !(await isOwner(token, `https://${team}`, ACCESS_AUD.trim(), OWNER_EMAIL))) {
      throw new AppError('access_denied')
    }
  }
  await next()
}

export const requireSameOrigin: MiddlewareHandler = async (c, next) => {
  const isRead = c.req.method === 'GET' || c.req.method === 'HEAD'
  if (!isRead && c.req.header('Origin') !== new URL(c.req.url).origin) throw new AppError('wrong_origin')
  await next()
}

export const privateResponse: MiddlewareHandler = async (c, next) => {
  await next()
  c.header('Cache-Control', 'private, no-store')
  c.header('X-Content-Type-Options', 'nosniff')
}
