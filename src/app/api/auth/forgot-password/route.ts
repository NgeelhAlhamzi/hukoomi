import { supabase } from '@/lib/supabase'
import bcrypt from 'bcryptjs'
import { createSessionToken, setSessionCookie, validatePassword } from '@/lib/auth'
import { auditLog } from '@/lib/app-actions'
import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'

const ADMIN_ROLES = ['super_admin', 'passport', 'idcard', 'traffic', 'business']

// POST: reset password using a code (or directly if demo_mode is on)
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { phone, email, username, code, newPassword } = body as {
      phone?: string; email?: string; username?: string; code?: string; newPassword?: string
    }

    const identifier = (email || phone || '').trim()
    if (!identifier || !newPassword) {
      return NextResponse.json({ error: 'أدخل الإيميل/الجوال وكلمة المرور الجديدة' }, { status: 400 })
    }
    const pwdErr = validatePassword(newPassword)
    if (pwdErr) {
      return NextResponse.json({ error: pwdErr }, { status: 400 })
    }

    // Look up user(s) by phone/email/username
    let query = supabase
      .from('users')
      .select('id, phone, email, username, role, is_active')

    if (username && username.trim()) {
      query = query.eq('username', username.trim())
    } else {
      query = query.or(`phone.eq.${identifier},email.ilike.${identifier.toLowerCase()},username.eq.${identifier}`)
    }

    const { data: users } = await query.limit(10)

    if (!users || users.length === 0) {
      return NextResponse.json({ error: 'الحساب مو موجود' }, { status: 404 })
    }

    // If multiple admins share the email, require username
    if (users.length > 1 && !username) {
      const allAdmins = users.every((u) => ADMIN_ROLES.includes(u.role))
      if (allAdmins) {
        return NextResponse.json({
          error: 'هذا الإيميل مسجل لعدة حسابات. اكتب اسم المستخدم أيضاً (admin / passport / idcard / traffic / business).',
          needUsername: true,
        }, { status: 400 })
      }
    }

    const userRow = users[0]

    // Check if demo_mode is on. If yes, skip code verification.
    let demoMode = false
    try {
      const { data: dm } = await supabase
        .from('settings')
        .select('value')
        .eq('key', 'demo_mode')
        .limit(1)
      if (dm && dm.length > 0 && dm[0].value === 'true') {
        demoMode = true
      }
    } catch { /* settings table may not exist */ }

    // Verify the reset code (unless demo_mode)
    if (!demoMode) {
      if (!code) {
        return NextResponse.json({ error: 'أدخل الكود' }, { status: 400 })
      }
      const { data: resetRow, error: resetError } = await supabase
        .from('password_resets')
        .select('id, phone, code, expires_at')
        .eq('phone', userRow.phone || identifier)
        .eq('code', code)
        .order('created_at', { ascending: false })
        .limit(1)
      if (resetError || !resetRow || resetRow.length === 0) {
        return NextResponse.json({ error: 'الكود غير صحيح' }, { status: 400 })
      }
      const reset = resetRow[0]
      if (new Date(reset.expires_at) < new Date()) {
        return NextResponse.json({ error: 'انتهت صلاحية الكود' }, { status: 400 })
      }
      // Delete the used code
      await supabase.from('password_resets').delete().eq('id', reset.id)
    }

    // Update password_hash with bcrypt
    const hash = bcrypt.hashSync(newPassword, 10)
    const { error: updateError } = await supabase
      .from('users')
      .update({ password_hash: hash })
      .eq('id', userRow.id)

    if (updateError) {
      return NextResponse.json({ error: 'فشل تحديث كلمة المرور' }, { status: 500 })
    }

    await auditLog(userRow.id, 'password_reset', `تغيير كلمة المرور (${userRow.username})`)

    // If the account is active, log them in directly
    if (userRow.is_active !== false) {
      const token = createSessionToken(userRow.id, userRow.role)
      await setSessionCookie(token)
      const role = (userRow.role || '').toLowerCase()
      let redirect = '/dashboard/citizen'
      if (role === 'super_admin') redirect = '/admin'
      else if (['passport', 'idcard', 'traffic', 'business'].includes(role)) redirect = `/dashboard/${role}`
      return NextResponse.json({ ok: true, redirect })
    }

    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('Forgot password POST error:', e)
    return NextResponse.json({ error: 'فشل تحديث كلمة المرور' }, { status: 500 })
  }
}

// PUT: generate a reset code and store it in password_resets
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json()
    const { email, phone, username } = body as { email?: string; phone?: string; username?: string }

    const identifier = (email || phone || '').trim()
    if (!identifier) {
      return NextResponse.json({ error: 'أدخل الإيميل أو الجوال' }, { status: 400 })
    }

    // Look up user(s)
    let query = supabase
      .from('users')
      .select('id, phone, email, username, role')

    if (username && username.trim()) {
      query = query.eq('username', username.trim())
    } else {
      query = query.or(`phone.eq.${identifier},email.ilike.${identifier.toLowerCase()},username.eq.${identifier}`)
    }

    const { data: users } = await query.limit(10)

    if (!users || users.length === 0) {
      return NextResponse.json({ error: 'الحساب مو موجود' }, { status: 404 })
    }

    // If multiple admins share the email, require username
    if (users.length > 1 && !username) {
      const allAdmins = users.every((u) => ADMIN_ROLES.includes(u.role))
      if (allAdmins) {
        return NextResponse.json({
          error: 'هذا الإيميل مسجل لعدة حسابات. اكتب اسم المستخدم أيضاً (admin / passport / idcard / traffic / business).',
          needUsername: true,
        }, { status: 400 })
      }
    }

    const userRow = users[0]

    // Generate 6-digit code
    const resetCode = String(Math.floor(100000 + Math.random() * 900000))
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000) // 10 minutes

    // Delete old codes for this phone, then insert the new one
    try {
      await supabase.from('password_resets').delete().eq('phone', userRow.phone || identifier)
    } catch { /* ignore */ }

    const { error: insertError } = await supabase.from('password_resets').insert({
      phone: userRow.phone || identifier,
      code: resetCode,
      expires_at: expiresAt.toISOString(),
    })

    if (insertError) {
      console.error('password_resets insert error:', insertError.message)
      // If table doesn't exist, return the code directly (demo fallback)
      return NextResponse.json({ ok: true, code: resetCode, demo: true })
    }

    // Check if demo_mode is on — if yes, show the code on screen
    let demoMode = false
    try {
      const { data: dm } = await supabase
        .from('settings')
        .select('value')
        .eq('key', 'demo_mode')
        .limit(1)
      if (dm && dm.length > 0 && dm[0].value === 'true') {
        demoMode = true
      }
    } catch { /* settings table may not exist */ }

    if (demoMode) {
      return NextResponse.json({ ok: true, code: resetCode, demo: true })
    }

    // In production, we'd send the code via SMS here. Since there's no SMS,
    // return "تم إرسال الكود" (the code is stored in password_resets for verification).
    return NextResponse.json({ ok: true, message: 'تم إرسال الكود' })
  } catch (e) {
    console.error('Generate reset code error:', e)
    return NextResponse.json({ error: 'فشل إرسال الكود' }, { status: 500 })
  }
}
