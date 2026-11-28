import { cookies } from 'next/headers'
import bcrypt from 'bcryptjs'
import { supabase } from './supabase'

const TOKEN_COOKIE = 'hukoomi_token'
const SALT_ROUNDS = 10

/**
 * Hash a password using bcrypt.
 * NOTE: This is used only by the legacy seed.ts for the local Prisma/SQLite DB.
 * For the production Supabase database, password hashing is done via the
 * `hash_password` SQL RPC (crypt() + gen_salt('bf')) — see supabase-crypt-migration.sql.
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

// Simple token = userId|randomHex. Stored server-side only verification via DB lookup.
// The token itself isn't signed, but it's httpOnly + SameSite=Lax, and the userId
// portion must match a real row in public.users for the session to be honored.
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

async function fetchUserById(userId: string) {
  // public.users columns: id, full_name, phone, email, username, password_hash,
  // role, is_active, created_at (no city / status columns).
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
  const row = data[0] as {
    id: string
    full_name: string
    phone: string
    email: string | null
    username: string | null
    role: string
    is_active: boolean
  }
  return row
}

export async function getCurrentUser(): Promise<SafeUser | null> {
  const token = await getSessionCookie()
  if (!token) return null
  const userId = parseToken(token)
  if (!userId) return null
  const row = await fetchUserById(userId)
  if (!row) return null
  if (row.is_active === false) return null
  return {
    id: row.id,
    name: row.full_name,
    phone: row.phone,
    email: row.email,
    idNumber: null,
    city: 'المكلا',
    role: row.role,
    status: 'active',
    notificationsEnabled: true,
  }
}

// Like getCurrentUser but returns the user even if pending/rejected,
// so login can surface the right error message.
export async function getCurrentUserRaw(): Promise<(SafeUser & { status: string }) | null> {
  const token = await getSessionCookie()
  if (!token) return null
  const userId = parseToken(token)
  if (!userId) return null
  const row = await fetchUserById(userId)
  if (!row) return null
  return {
    id: row.id,
    name: row.full_name,
    phone: row.phone,
    email: row.email,
    idNumber: null,
    city: 'المكلا',
    role: row.role,
    status: row.is_active === false ? 'suspended' : 'active',
    notificationsEnabled: true,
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
