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

    const hash = bcrypt.hashSync(password, 10)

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
