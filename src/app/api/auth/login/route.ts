import { supabase } from '@/lib/supabase'
import bcrypt from 'bcryptjs'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { phone, password } = body as { phone?: string; password?: string }

    if (!phone || !password) {
      return NextResponse.json({ error: 'أدخل رقم الجوال وكلمة المرور' }, { status: 400 })
    }

    const identifier = phone.trim()

    // Search by phone first, then username
    let userRow: { id: string; full_name: string; phone: string; username: string; password_hash: string; role: string; is_active: boolean } | null = null

    const { data: byPhone } = await supabase
      .from('users')
      .select('id, full_name, phone, username, password_hash, role, is_active')
      .eq('phone', identifier)
      .limit(1)

    if (byPhone && byPhone.length > 0) {
      userRow = byPhone[0]
    } else {
      const { data: byUsername } = await supabase
        .from('users')
        .select('id, full_name, phone, username, password_hash, role, is_active')
        .eq('username', identifier)
        .limit(1)

      if (byUsername && byUsername.length > 0) {
        userRow = byUsername[0]
      }
    }

    if (!userRow) {
      return NextResponse.json({ error: 'رقم الجوال أو كلمة المرور غير صحيحة' }, { status: 401 })
    }

    if (!userRow.is_active) {
      return NextResponse.json({ error: 'هذا الحساب غير نشط' }, { status: 403 })
    }

    // Compare password with bcrypt
    const valid = bcrypt.compareSync(password, userRow.password_hash)
    if (!valid) {
      return NextResponse.json({ error: 'رقم الجوال أو كلمة المرور غير صحيحة' }, { status: 401 })
    }

    // Log activity
    await supabase.from('audit_logs').insert({
      user_id: userRow.id,
      action: 'login',
      details: `دخول ${userRow.role}`,
    })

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
