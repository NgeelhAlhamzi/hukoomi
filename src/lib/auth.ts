import bcrypt from 'bcryptjs'
import { db } from './db'
import { cookies } from 'next/headers'

const TOKEN_COOKIE = 'hukoomi_token'
const SALT_ROUNDS = 10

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

// Simple token = userId|randomHex. Stored server-side only verification via DB lookup.
export function generateToken(userId: string): string {
  const rand = Math.random().toString(36).slice(2) + Date.now().toString(36)
  return `${userId}|${rand}`
}

export function parseToken(token: string | undefined | null): string | null {
  if (!token) return null
  const idx = token.indexOf('|')
  if (idx < 0) return null
  return token.slice(0, idx)
}

export async function setSessionCookie(token: string) {
  const store = await cookies()
  store.set(TOKEN_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7, // 7 days
  })
}

export async function clearSessionCookie() {
  const store = await cookies()
  store.delete(TOKEN_COOKIE)
}

export async function getSessionCookie(): Promise<string | undefined> {
  const store = await cookies()
  return store.get(TOKEN_COOKIE)?.value
}

export type SafeUser = {
  id: string
  name: string
  phone: string
  email: string | null
  idNumber: string | null
  city: string
  role: string
  status: string
  notificationsEnabled: boolean
  theme?: string
}

export async function getCurrentUser(): Promise<SafeUser | null> {
  const token = await getSessionCookie()
  if (!token) return null
  const userId = parseToken(token)
  if (!userId) return null
  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user) return null
  if (user.status !== 'active') return null
  return {
    id: user.id,
    name: user.name,
    phone: user.phone,
    email: user.email,
    idNumber: user.idNumber,
    city: user.city,
    role: user.role,
    status: user.status,
    notificationsEnabled: user.notificationsEnabled,
    theme: user.theme,
  }
}

// Like getCurrentUser but returns the user even if pending/rejected,
// so login can surface the right error message.
export async function getCurrentUserRaw(): Promise<(SafeUser & { status: string }) | null> {
  const token = await getSessionCookie()
  if (!token) return null
  const userId = parseToken(token)
  if (!userId) return null
  const user = await db.user.findUnique({ where: { id: userId } })
  if (!user) return null
  return {
    id: user.id,
    name: user.name,
    phone: user.phone,
    email: user.email,
    idNumber: user.idNumber,
    city: user.city,
    role: user.role,
    status: user.status,
    notificationsEnabled: user.notificationsEnabled,
    theme: user.theme,
  }
}

export async function requireUser(): Promise<SafeUser> {
  const u = await getCurrentUser()
  if (!u) throw new Error('UNAUTHORIZED')
  return u
}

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
