import { supabase } from '@/lib/supabase'
import bcrypt from 'bcryptjs'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { name, phone, email, password, confirmPassword } = body as {
      name?: string; phone?: string; email?: string; password?: string; confirmPassword?: string
    }

    if (!name || !phone || !password) {
      return NextResponse.json({ error: 'كل الحقول المطلوبة يجب تعبئتها' }, { status: 400 })
    }
    if (confirmPassword !== password) {
      return NextResponse.json({ error: 'كلمتا المرور غير متطابقتين' }, { status: 400 })
    }
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      return NextResponse.json({ error: 'كلمة المرور: 8 أحرف على الأقل، حرف كبير، رقم' }, { status: 400 })
    }

    // Check phone uniqueness
    const { data: existing } = await supabase
      .from('users')
      .select('id')
      .eq('phone', phone.trim())
      .limit(1)

    if (existing && existing.length > 0) {
      return NextResponse.json({ error: 'هذا الرقم مسجل مسبقاً، سجل دخول أو استخدم رقم ثاني' }, { status: 409 })
    }

    // Hash password
    const hash = bcrypt.hashSync(password, 10)

    // Insert user
    const { data: newUser, error: insertError } = await supabase
      .from('users')
      .insert({
        full_name: name.trim(),
        phone: phone.trim(),
        email: email?.trim() || `${phone.trim()}@hukoomi.ye`,
        username: phone.trim(),
        password_hash: hash,
        role: 'citizen',
        is_active: true,
      })
      .select('id, full_name, phone, role')
      .single()

    if (insertError || !newUser) {
      console.error('Insert error:', insertError?.message)
      return NextResponse.json({ error: 'فشل إنشاء الحساب' }, { status: 500 })
    }

    return NextResponse.json({
      user: {
        id: newUser.id,
        name: newUser.full_name,
        phone: newUser.phone,
        role: newUser.role,
        city: 'المكلا',
      },
    })
  } catch (e) {
    console.error('Register error:', e)
    return NextResponse.json({ error: 'فشل إنشاء الحساب' }, { status: 500 })
  }
}
