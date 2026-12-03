import { cookies, headers } from 'next/headers'
import bcrypt from 'bcryptjs'
import { supabase } from './supabase'
import { jwtSign, jwtVerify, type JwtPayload } from './jwt'

const TOKEN_COOKIE = 'hukoomi_token'
const SALT_ROUNDS = 10

/**
 * Hash a password using bcrypt (compatible with pgcrypto's bf hashes).
 * Used only on the server — never exposed to the client.
 */
export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, SALT_ROUNDS)
}

export function verifyPassword(password: string, hash: string): boolean {
  try {
    return bcrypt.compareSync(password, hash)
  } catch {
    return false
  }
}

// ===== Session (JWT in httpOnly cookie) =====

export function createSessionToken(userId: string, role: string): string {
  return jwtSign({ sub: userId, role })
}

export function verifySessionToken(token: string | undefined | null): JwtPayload | null {
  if (!token) return null
  return jwtVerify(token)
}

// Determine if the request is over HTTPS by checking x-forwarded-proto.
// In production behind a reverse proxy (Caddy/Cloudflare), this header is set
// to "https". In dev (plain HTTP), it's absent or "http".
async function isSecureRequest(): Promise<boolean> {
  try {
    const h = await headers()
    const xfp = h.get('x-forwarded-proto') || ''
    return xfp.toLowerCase().includes('https')
  } catch {
    return false
  }
}

export async function setSessionCookie(token: string) {
  const store = await cookies()
  const secure = await isSecureRequest()
  store.set(TOKEN_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7, // 7 days
  })
}

export async function clearSessionCookie() {
  const store = await cookies()
  const secure = await isSecureRequest()
  store.set(TOKEN_COOKIE, '', {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  })
}

export async function getSessionCookie(): Promise<string | undefined> {
  const store = await cookies()
  return store.get(TOKEN_COOKIE)?.value
}

/**
 * Read the Bearer token from the Authorization header (fallback when cookies
 * are blocked by WebView / iframe / strict SameSite policies).
 */
async function getBearerToken(): Promise<string | undefined> {
  try {
    const h = await headers()
    const auth = h.get('authorization') || ''
    if (auth.toLowerCase().startsWith('bearer ')) {
      return auth.slice(7).trim()
    }
  } catch { /* ignore */ }
  return undefined
}

/**
 * Get the session token from either the httpOnly cookie or the Authorization
 * header. The header fallback ensures the app works in WebView / Preview
 * environments where cookies are blocked.
 */
async function getSessionToken(): Promise<string | undefined> {
  // 1) Try cookie first (preferred — httpOnly, secure)
  const cookieToken = await getSessionCookie()
  if (cookieToken) return cookieToken
  // 2) Fall back to Authorization: Bearer header (for WebView / Preview)
  return getBearerToken()
}

/**
 * Get the session token from any available source: cookie, Authorization
 * header, or URL query parameter. The query param fallback is used by
 * dashboard pages when cookies are blocked (WebView / iframe).
 */
export async function getSessionTokenFromAnySource(searchParams?: { token?: string }): Promise<string | undefined> {
  // 1) Try cookie
  const cookieToken = await getSessionCookie()
  if (cookieToken) return cookieToken
  // 2) Try Authorization header
  const bearer = await getBearerToken()
  if (bearer) return bearer
  // 3) Try URL query param (last resort for WebView / iframe)
  if (searchParams?.token) return searchParams.token
  return undefined
}

/**
 * Get the current user from any token source (cookie, header, or query param).
 * Used by dashboard pages that need to work even when cookies are blocked.
 */
export async function getCurrentUserFromAnySource(searchParams?: { token?: string }): Promise<SafeUser | null> {
  const token = await getSessionTokenFromAnySource(searchParams)
  const payload = verifySessionToken(token)
  if (!payload) return null
  const row = await fetchUserById(payload.sub)
  if (!row) return null
  if (row.is_active === false) return null
  return {
    id: row.id,
    name: row.full_name,
    phone: row.phone,
    email: row.email,
    username: row.username,
    role: row.role,
    status: 'active',
    is_active: true,
  }
}

// ===== Current user (from JWT + DB lookup) =====

export type SafeUser = {
  id: string
  name: string
  phone: string
  email: string | null
  username: string | null
  role: string
  status: string
  is_active: boolean
}

async function fetchUserById(userId: string) {
  // public.users columns: id, full_name, phone, email, username, password_hash,
  // role, is_active, created_at.
  // NEVER select password_hash here — this function is used by every API.
  const { data, error } = await supabase
    .from('users')
    .select('id, full_name, phone, email, username, role, is_active')
    .eq('id', userId)
    .limit(1)
  if (error) {
    console.error('getCurrentUser: supabase error:', error.message)
    return null
  }
  if (!data || data.length === 0) return null
  return data[0] as {
    id: string
    full_name: string
    phone: string
    email: string | null
    username: string | null
    role: string
    is_active: boolean
  }
}

/**
 * Get the currently authenticated user from the JWT cookie + DB.
 * Returns null if: no cookie, invalid JWT, user not found, or is_active=false.
 */
export async function getCurrentUser(): Promise<SafeUser | null> {
  const token = await getSessionToken()
  const payload = verifySessionToken(token)
  if (!payload) return null
  const row = await fetchUserById(payload.sub)
  if (!row) return null
  if (row.is_active === false) return null
  return {
    id: row.id,
    name: row.full_name,
    phone: row.phone,
    email: row.email,
    username: row.username,
    role: row.role,
    status: 'active',
    is_active: true,
  }
}

/**
 * Like getCurrentUser but returns the user even if suspended,
 * so login can surface the right error message.
 */
export async function getCurrentUserRaw(): Promise<SafeUser | null> {
  const token = await getSessionToken()
  const payload = verifySessionToken(token)
  if (!payload) return null
  const row = await fetchUserById(payload.sub)
  if (!row) return null
  return {
    id: row.id,
    name: row.full_name,
    phone: row.phone,
    email: row.email,
    username: row.username,
    role: row.role,
    status: row.is_active === false ? 'suspended' : 'active',
    is_active: row.is_active,
  }
}

export async function requireUser(): Promise<SafeUser> {
  const u = await getCurrentUser()
  if (!u) throw new Error('UNAUTHORIZED')
  return u
}

/**
 * Require the caller to be authenticated and have one of the given roles.
 * Throws 'UNAUTHORIZED' (no session) or 'FORBIDDEN' (wrong role).
 */
export async function requireAdmin(roles: string[]): Promise<SafeUser> {
  const u = await getCurrentUser()
  if (!u) throw new Error('UNAUTHORIZED')
  if (!roles.includes(u.role)) throw new Error('FORBIDDEN')
  return u
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) return 'كلمة المرور يجب أن تكون 8 أحرف على الأقل'
  if (!/[A-Z]/.test(password)) return 'كلمة المرور يجب أن تحتوي على حرف كبير واحد على الأقل'
  if (!/[0-9]/.test(password)) return 'كلمة المرور يجب أن تحتوي على رقم واحد على الأقل'
  return null
}

export { TOKEN_COOKIE }
