import { supabase } from '@/lib/supabase'
import bcrypt from 'bcryptjs'
import { generateToken, setSessionCookie } from '@/lib/auth'
import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'

// In-memory failed-attempt tracking for the "3 strikes → wait 1 minute" rule.
// Keyed by identifier+ip. Small and ephemeral — fine for a single-instance deploy.
const failedAttempts = new Map<string, { count: number; lockedUntil: number }>()

function getClientKey(req: NextRequest, identifier: string): string {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || req.headers.get('x-real-ip') || 'unknown'
  return `${identifier}:${ip}`
}

function checkRateLimit(key: string): { locked: boolean; remainingMs: number } {
  const entry = failedAttempts.get(key)
  if (!entry) return { locked: false, remainingMs: 0 }
  const now = Date.now()
  if (entry.lockedUntil > now) {
    return { locked: true, remainingMs: entry.lockedUntil - now }
  }
  if (entry.lockedUntil > 0 && entry.lockedUntil <= now) {
    // Lock expired — reset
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

    // Two-stage lookup:
    // 1) If an explicit username was provided (e.g. for shared-email admins), match by username first.
    // 2) Otherwise, look up by phone OR username OR email.
    //    - If the identifier matches multiple rows (shared email for admins), we ask the
    //      caller to also provide a username.
    let query = supabase
      .from('users')
      .select('id, full_name, phone, email, username, password_hash, role, is_active')

    if (explicitUsername && explicitUsername.trim()) {
      // Login using (identifier, username) pair — identifier can be email/phone, username disambiguates
      query = query.eq('username', explicitUsername.trim())
    } else {
      query = query.or(`phone.eq.${identifier},username.eq.${identifier},email.eq.${identifier}`)
    }

    const { data: users, error: queryError } = await query.limit(10)

    if (queryError || !users || users.length === 0) {
      recordFailure(key)
      return NextResponse.json({ error: 'رقم الجوال أو كلمة المرور غير صحيحة' }, { status: 401 })
    }

    // If multiple users share the email and no username was given, ask for username.
    if (users.length > 1 && !explicitUsername) {
      const allAdmins = users.every((u) => ['super_admin', 'passport', 'idcard', 'traffic', 'business'].includes(u.role))
      if (allAdmins) {
        return NextResponse.json({
          error: 'هذا الإيميل مسجل لعدة حسابات. اكتب اسم المستخدم أيضاً (admin / passport / idcard / traffic / business).',
          needUsername: true,
        }, { status: 400 })
      }
    }

    // Pick the first match (by now it's unique either via username or a single identifier match)
    const userRow = users[0]

    // Block inactive accounts
    if (userRow.is_active === false) {
      return NextResponse.json({ error: 'هذا الحساب غير نشط. تواصل مع الإدارة' }, { status: 403 })
    }

    // Verify password.
    // Primary: crypt() via check_login RPC.
    // Fallback: bcryptjs compare for legacy bcrypt hashes.
    let valid = false

    if (!valid) {
      try {
        const { data: rpcResult, error: rpcError } = await supabase.rpc('check_login', {
          input_password: password,
          input_hash: userRow.password_hash,
        })
        if (rpcError) {
          if (!/could not find the function/i.test(rpcError.message)) {
            console.error('check_login RPC error:', rpcError.message)
          }
        }
        if (rpcResult === true) valid = true
      } catch (e) {
        console.error('check_login exception:', e)
      }
    }

    if (!valid && userRow.password_hash && /^\$2[aby]\$/.test(userRow.password_hash)) {
      try {
        valid = bcrypt.compareSync(password, userRow.password_hash)
      } catch (e) {
        console.error('bcrypt compare exception:', e)
      }
    }

    if (!valid) {
      recordFailure(key)
      return NextResponse.json({ error: 'رقم الجوال أو كلمة المرور غير صحيحة' }, { status: 401 })
    }

    // Success — clear any rate-limit failures for this identifier
    clearFailures(key)

    // Save user session server-side via httpOnly cookie
    const token = generateToken(userRow.id)
    await setSessionCookie(token)

    // Log activity
    try {
      await supabase.from('audit_logs').insert({
        user_id: userRow.id,
        action: 'login',
        details: `دخول ${userRow.role}`,
      })
    } catch { /* ignore */ }

    // Never return password_hash — only the fields listed in the golden rule
    return NextResponse.json({
      user: {
        id: userRow.id,
        name: userRow.full_name,
        username: userRow.username,
        phone: userRow.phone,
        email: userRow.email,
        role: userRow.role,
        city: 'المكلا',
      },
    })
  } catch (e) {
    console.error('Login error:', e)
    return NextResponse.json({ error: 'رقم الجوال أو كلمة المرور غير صحيحة' }, { status: 401 })
  }
}
