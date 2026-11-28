import { supabase } from '@/lib/supabase'
import bcrypt from 'bcryptjs'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { phone, password } = body as { phone?: string; password?: string }

    if (!phone || !password) {
      return NextResponse.json({ error: 'أدخل رقم الجوال أو اسم المستخدم وكلمة المرور' }, { status: 400 })
    }

    const identifier = phone.trim()

    // Search by phone, username, or email
    const { data: users } = await supabase
      .from('users')
      .select('id, full_name, phone, email, username, password_hash, role, is_active')
      .or(`phone.eq.${identifier},username.eq.${identifier},email.eq.${identifier}`)
      .limit(1)

    if (!users || users.length === 0) {
      return NextResponse.json({ error: 'رقم الجوال أو كلمة المرور غير صحيحة' }, { status: 401 })
    }

    const userRow = users[0]

    // Try check_login RPC (crypt-based), fallback to bcryptjs
    let valid = false
    try {
      const { data: rpcResult } = await supabase.rpc('check_login', {
        input_password: password,
        input_hash: userRow.password_hash,
      })
      if (rpcResult === true) valid = true
    } catch { /* ignore */ }

    if (!valid) {
      valid = bcrypt.compareSync(password, userRow.password_hash)
    }

    if (!valid) {
      return NextResponse.json({ error: 'رقم الجوال أو كلمة المرور غير صحيحة' }, { status: 401 })
    }

    // Log activity
    try {
      await supabase.from('audit_logs').insert({
        user_id: userRow.id,
        action: 'login',
        details: `دخول ${userRow.role}`,
      })
    } catch { /* ignore */ }

    return NextResponse.json({
      user: {
        id: userRow.id,
        name: userRow.full_name,
        phone: userRow.phone,
        role: userRow.role,
        city: 'المكلا',
      },
    })
  } catch (e) {
    console.error('Login error:', e)
    return NextResponse.json({ error: 'رقم الجوال أو كلمة المرور غير صحيحة' }, { status: 401 })
  }
}
