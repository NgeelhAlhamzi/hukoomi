import { supabase } from '@/lib/supabase'
import bcrypt from 'bcryptjs'
import { createSessionToken, setSessionCookie, validatePassword } from '@/lib/auth'
import { auditLog } from '@/lib/app-actions'
import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'

const VALID_CITIES = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين']

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { name, idNumber, phone, email, city, username, password, confirmPassword } = body as {
      name?: string; idNumber?: string; phone?: string; email?: string
      city?: string; username?: string; password?: string; confirmPassword?: string
    }

    // Validate required fields
    if (!name || !phone || !email || !username || !password) {
      return NextResponse.json({ error: 'كل الحقول المطلوبة يجب تعبئتها' }, { status: 400 })
    }
    if (confirmPassword !== password) {
      return NextResponse.json({ error: 'كلمتا المرور غير متطابقتين' }, { status: 400 })
    }
    const pwdErr = validatePassword(password)
    if (pwdErr) {
      return NextResponse.json({ error: pwdErr }, { status: 400 })
    }
    if (!VALID_CITIES.includes(city || '')) {
      return NextResponse.json({ error: 'المحافظة غير صحيحة' }, { status: 400 })
    }

    // Check uniqueness of phone, email, and username (for citizens — admins can share email)
    const { data: existing } = await supabase
      .from('users')
      .select('id, phone, email, username, role')
      .or(`phone.eq.${phone.trim()},email.ilike.${email.trim().toLowerCase()},username.eq.${username.trim()}`)
      .limit(5)

    if (existing && existing.length > 0) {
      for (const u of existing) {
        // If the conflicting account is a citizen, block.
        if (u.role === 'citizen') {
          if (u.phone === phone.trim()) return NextResponse.json({ error: 'هذا الرقم مسجل مسبقاً' }, { status: 409 })
          if ((u.email || '').toLowerCase() === email.trim().toLowerCase()) return NextResponse.json({ error: 'هذا الإيميل مسجل مسبقاً' }, { status: 409 })
          if (u.username === username.trim()) return NextResponse.json({ error: 'اسم المستخدم مسجل مسبقاً' }, { status: 409 })
        }
      }
    }

    const hash = bcrypt.hashSync(password, 10)
    const fallbackEmail = email.trim().toLowerCase()

    // INSERT into users (role is always 'citizen' — server ignores any role from client)
    const { data: newUser, error: insertError } = await supabase
      .from('users')
      .insert({
        full_name: name.trim(),
        phone: phone.trim(),
        email: fallbackEmail,
        username: username.trim(),
        password_hash: hash,
        role: 'citizen',
        is_active: true,
      })
      .select('id, full_name, phone, email, username, role')
      .single()

    if (insertError || !newUser) {
      console.error('Register insert error:', insertError?.message)
      return NextResponse.json({ error: 'فشل إنشاء الحساب' }, { status: 500 })
    }

    // Store city, id_number, and notif preference in settings (no columns on users)
    const settingsRows = [
      { key: `city:${newUser.id}`, value: city || 'المكلا' },
      { key: `idnum:${newUser.id}`, value: idNumber?.trim() || '' },
      { key: `notif:${newUser.id}`, value: 'true' },
    ]
    try {
      await supabase.from('settings').upsert(settingsRows, { onConflict: 'key' })
    } catch (e) {
      console.error('Register settings upsert error:', e)
      // Non-fatal — user can still log in
    }

    // Audit log
    await auditLog(newUser.id, 'register', `تسجيل مواطن جديد: ${newUser.full_name}`)

    // Create session and log in directly
    const token = createSessionToken(newUser.id, newUser.role)
    await setSessionCookie(token)
    await auditLog(newUser.id, 'login', 'دخول بعد التسجيل')

    return NextResponse.json({
      user: {
        id: newUser.id,
        full_name: newUser.full_name,
        name: newUser.full_name,
        username: newUser.username,
        phone: newUser.phone,
        email: newUser.email,
        role: newUser.role,
      },
      redirect: '/dashboard/citizen',
    })
  } catch (e) {
    console.error('Register error:', e)
    return NextResponse.json({ error: 'فشل إنشاء الحساب' }, { status: 500 })
  }
}
