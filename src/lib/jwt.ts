import { createHmac } from 'crypto'

// JWT (HS256) sign/verify using Node's crypto module.
// No external deps. Secret is derived from a env var with a stable fallback
// so sessions survive dev server restarts. In production, set JWT_SECRET.

const SECRET = process.env.JWT_SECRET || 'hukoomi-yemen-gov-services-2026-secret-key-stable'

if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'production') {
  console.warn('WARNING: JWT_SECRET not set in production. Using fallback.')
}

export type JwtPayload = {
  sub: string // user id
  role: string
  iat: number
  exp: number
}

function base64UrlEncode(input: string | Buffer): string {
  const b = Buffer.isBuffer(input) ? input : Buffer.from(input, 'utf8')
  return b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/')
  const pad = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4))
  return Buffer.from(padded + pad, 'base64').toString('utf8')
}

function sign(data: string): string {
  return createHmac('sha256', SECRET).update(data).digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function jwtSign(payload: Omit<JwtPayload, 'iat' | 'exp'>, expiresInSeconds = 60 * 60 * 24 * 7): string {
  const header = { alg: 'HS256', typ: 'JWT' }
  const now = Math.floor(Date.now() / 1000)
  const fullPayload: JwtPayload = {
    ...payload,
    iat: now,
    exp: now + expiresInSeconds,
  }
  const headerB64 = base64UrlEncode(JSON.stringify(header))
  const payloadB64 = base64UrlEncode(JSON.stringify(fullPayload))
  const data = `${headerB64}.${payloadB64}`
  const signature = sign(data)
  return `${data}.${signature}`
}

export function jwtVerify(token: string): JwtPayload | null {
  if (!token) return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const [headerB64, payloadB64, signature] = parts
  const data = `${headerB64}.${payloadB64}`
  const expectedSig = sign(data)
  if (signature !== expectedSig) return null
  try {
    const payload = JSON.parse(base64UrlDecode(payloadB64)) as JwtPayload
    const now = Math.floor(Date.now() / 1000)
    if (payload.exp && payload.exp < now) return null
    return payload
  } catch {
    return null
  }
}
