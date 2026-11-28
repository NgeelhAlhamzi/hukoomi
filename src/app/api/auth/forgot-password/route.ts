import { createClient } from '@supabase/supabase-js'
import bcrypt from 'bcryptjs'
import { NextRequest, NextResponse } from 'next/server'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { phone, newPassword } = body as { phone?: string; newPassword?: string }

    if (!phone || !newPassword) {
      return NextResponse.json({ error: 'أدخل رقم الجوال وكلمة المرور الجديدة' }, { status: 400 })
    }
    if (newPassword.length < 8 || !/[A-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      return NextResponse.json({ error: 'كلمة المرور: 8 أحرف على الأقل، حرف كبير، رقم' }, { status: 400 })
    }

    const { data: user } = await supabase
      .from('users')
      .select('id, phone')
      .eq('phone', phone.trim())
      .limit(1)

    if (!user || user.length === 0) {
      return NextResponse.json({ error: 'رقم الجوال غير مسجل' }, { status: 404 })
    }

    const hash = bcrypt.hashSync(newPassword, 10)

    const { error: updateError } = await supabase
      .from('users')
      .update({ password_hash: hash })
      .eq('id', user[0].id)

    if (updateError) {
      return NextResponse.json({ error: 'فشل تحديث كلمة المرور' }, { status: 500 })
    }

    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('Forgot password error:', e)
    return NextResponse.json({ error: 'فشل تحديث كلمة المرور' }, { status: 500 })
  }
}
