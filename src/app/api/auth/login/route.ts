import { supabase } from '@/lib/supabase'
import bcrypt from 'bcryptjs'
import { createSessionToken, setSessionCookie } from '@/lib/auth'
import { auditLog } from '@/lib/app-actions'
import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'

// In-memory failed-attempt tracking for the "3 strikes → wait 1 minute" rule.
// Keyed by identifier+ip. Small and ephemeral — fine for a single-instance deploy.
const failedAttempts = new Map<string, { count: number; lockedUntil: number }>()

function getClientKey(req: NextRequest, identifier: string): string {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || req.headers.get('x-real-ip') || 'unknown'
  return `${identifier.toLowerCase()}:${ip}`
}

function checkRateLimit(key: string): { locked: boolean; remainingMs: number } {
  const entry = failedAttempts.get(key)
  if (!entry) return { locked: false, remainingMs: 0 }
  const now = Date.now()
  if (entry.lockedUntil > now) {
    return { locked: true, remainingMs: entry.lockedUntil - now }
  }
  if (entry.lockedUntil > 0 && entry.lockedUntil <= now) {
    failedAttempts.delete(key)
  }
  return { locked: false, remainingMs: 0 }
}

function recordFailure(key: string) {
  const entry = failedAttempts.get(key) || { count: 0, lockedUntil: 0 }
  entry.count += 1
  if (entry.count >= 3) {
    entry.lockedUntil = Date.now() + 60 * 1000 // 1 minute
    entry.count = 0
  }
  failedAttempts.set(key, entry)
}

function clearFailures(key: string) {
  failedAttempts.delete(key)
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { phone, password, username: explicitUsername } = body as {
      phone?: string; password?: string; username?: string
    }

    if (!phone || !password) {
      return NextResponse.json({ error: 'أدخل رقم الجوال أو اسم المستخدم وكلمة المرور' }, { status: 400 })
    }

    const identifier = phone.trim()

    // Rate limit check
    const key = getClientKey(req, identifier)
    const rl = checkRateLimit(key)
    if (rl.locked) {
      const seconds = Math.ceil(rl.remainingMs / 1000)
      return NextResponse.json(
        { error: `حاول بعد دقيقة (${seconds} ثانية)` },
        { status: 429 },
      )
    }

    // Check audit_logs for login_failed count in the last minute for this identifier.
    // This is a server-side rate limit that survives process restarts.
    const oneMinuteAgo = new Date(Date.now() - 60 * 1000).toISOString()
    try {
      const { count: recentFails } = await supabase
        .from('audit_logs')
        .select('id', { count: 'exact', head: true })
        .eq('action', 'login_failed')
        .gte('created_at', oneMinuteAgo)
        .or(`details.ilike.%${identifier}%`)
      if (recentFails && recentFails >= 3) {
        return NextResponse.json({ error: 'حاول بعد دقيقة' }, { status: 429 })
      }
    } catch { /* audit_logs may not exist — fall through to in-memory limit */ }

    // Two-stage lookup:
    // 1) If an explicit username was provided (e.g. for shared-email admins), match by username first.
    // 2) Otherwise, look up by phone OR username OR email (case-insensitive on email).
    let query = supabase
      .from('users')
      .select('id, full_name, phone, email, username, password_hash, role, is_active')

    if (explicitUsername && explicitUsername.trim()) {
      query = query.eq('username', explicitUsername.trim())
    } else {
      query = query.or(`phone.eq.${identifier},username.eq.${identifier},email.ilike.${identifier}`)
    }

    const { data: users, error: queryError } = await query.limit(10)

    if (queryError || !users || users.length === 0) {
      await auditLog(null, 'login_failed', `محاولة دخول فاشلة: ${identifier}`)
      return NextResponse.json({ error: 'الحساب مو موجود، تأكد من الجوال أو الإيميل أو اسم المستخدم' }, { status: 401 })
    }

    // If multiple users share the email and no username was given, ask for username.
    if (users.length > 1 && !explicitUsername) {
      const ADMIN_ROLES = ['super_admin', 'passport', 'idcard', 'traffic', 'business']
      const allAdmins = users.every((u) => ADMIN_ROLES.includes(u.role))
      if (allAdmins) {
        return NextResponse.json({
          error: 'هذا الإيميل مسجل لعدة حسابات. اكتب اسم المستخدم أيضاً (admin / passport / idcard / traffic / business).',
          needUsername: true,
        }, { status: 400 })
      }
    }

    const userRow = users[0]

    // Block inactive accounts
    if (userRow.is_active === false) {
      return NextResponse.json({ error: 'حسابك موقوف، تواصل مع الإدارة' }, { status: 403 })
    }

    // Verify password using bcrypt (pgcrypto bf hashes are bcrypt-compatible).
    let valid = false
    if (userRow.password_hash) {
      try {
        valid = bcrypt.compareSync(password, userRow.password_hash)
      } catch (e) {
        console.error('bcrypt compare exception:', e)
      }
    }

    if (!valid) {
      recordFailure(key)
      await auditLog(userRow.id, 'login_failed', `كلمة مرور خاطئة للمستخدم ${userRow.username || identifier}`)
      return NextResponse.json({ error: 'كلمة المرور غلط' }, { status: 401 })
    }

    // Success — clear any rate-limit failures for this identifier
    clearFailures(key)

    // Create JWT session
    const token = createSessionToken(userRow.id, userRow.role)
    await setSessionCookie(token)

    // Log activity
    await auditLog(userRow.id, 'login', `دخول ${userRow.role}`)

    // Determine redirect URL based on role
    const role = (userRow.role || '').toLowerCase()
    let redirect: string
    if (role === 'super_admin') redirect = '/admin'
    else if (role === 'passport') redirect = '/dashboard/passport'
    else if (role === 'idcard') redirect = '/dashboard/idcard'
    else if (role === 'traffic') redirect = '/dashboard/traffic'
    else if (role === 'business') redirect = '/dashboard/business'
    else if (role === 'tax_admin') redirect = '/dashboard/tax'
    else redirect = '/dashboard/citizen'

    // Never return password_hash — only the fields listed in the spec
    // Return the token so the client can store it in localStorage as a fallback
    // for environments where cookies are blocked (WebView, iframe, strict SameSite).
    return NextResponse.json({
      user: {
        id: userRow.id,
        full_name: userRow.full_name,
        name: userRow.full_name,
        username: userRow.username,
        phone: userRow.phone,
        email: userRow.email,
        role: userRow.role,
      },
      token,
      redirect,
    })
  } catch (e) {
    console.error('Login error:', e)
    return NextResponse.json({ error: 'رقم الجوال أو كلمة المرور غير صحيحة' }, { status: 401 })
  }
}
