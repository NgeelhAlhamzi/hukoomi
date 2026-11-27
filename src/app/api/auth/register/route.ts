import { createAdminClient } from '@/lib/supabase'
import { NextRequest, NextResponse } from 'next/server'

// ============================================================
// API ROUTE: /api/auth/register
// Creates auth user + users row in Supabase
// ============================================================

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { name, idNumber, phone, email, city, password, confirmPassword } = body as {
      name?: string; idNumber?: string; phone?: string; email?: string; city?: string; password?: string; confirmPassword?: string
    }

    if (!name || !phone || !city || !password) {
      return NextResponse.json({ error: 'كل الحقول المطلوبة يجب تعبئتها' }, { status: 400 })
    }
    if (confirmPassword !== password) {
      return NextResponse.json({ error: 'كلمتا المرور غير متطابقتين' }, { status: 400 })
    }
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      return NextResponse.json({ error: 'كلمة المرور: 8 أحرف على الأقل، حرف كبير، رقم' }, { status: 400 })
    }

    const validCities = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين']
    if (!validCities.includes(city)) {
      return NextResponse.json({ error: 'اختر محافظة صحيحة' }, { status: 400 })
    }

    const supabase = createAdminClient()

    // Check phone uniqueness
    const { data: existing } = await supabase
      .from('users')
      .select('id')
      .or(`phone.eq.${phone}`)
      .limit(1)

    if (existing && existing.length > 0) {
      return NextResponse.json({ error: 'هذا الرقم مسجل مسبقاً، سجل دخول أو استخدم رقم ثاني' }, { status: 409 })
    }

    // Use email or generate a placeholder
    const userEmail = email?.trim() || `${phone}@hukoomi.ye`

    // Create auth user
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: userEmail,
      password,
      email_confirm: true,
      user_metadata: { full_name: name, phone, id_number: idNumber },
    })

    if (authError || !authData.user) {
      console.error('Auth error:', authError?.message)
      return NextResponse.json({ error: 'فشل إنشاء الحساب: ' + (authError?.message || 'خطأ غير معروف') }, { status: 500 })
    }

    // Insert into users table
    const { error: dbError } = await supabase
      .from('users')
      .insert({
        id: authData.user.id,
        full_name: name.trim(),
        phone: phone.trim(),
        email: userEmail.toLowerCase(),
        role: 'citizen',
        status: 'pending_approval',
        city,
      })

    if (dbError) {
      console.error('DB error:', dbError.message)
      // Try to clean up auth user
      await supabase.auth.admin.deleteUser(authData.user.id)
      return NextResponse.json({ error: 'فشل حفظ بيانات المستخدم' }, { status: 500 })
    }

    // Log activity
    await supabase.from('activity_logs').insert({
      user_id: authData.user.id,
      action: 'register',
      details: 'تسجيل مواطن جديد - بانتظار الموافقة',
    })

    return NextResponse.json({
      user: {
        id: authData.user.id,
        name: name.trim(),
        phone: phone.trim(),
        email: userEmail,
        role: 'citizen',
        status: 'pending_approval',
      },
    })
  } catch (e) {
    console.error('Register error:', e)
    return NextResponse.json({ error: 'حدث خطأ في الاتصال، حاول مرة أخرى' }, { status: 500 })
  }
}
