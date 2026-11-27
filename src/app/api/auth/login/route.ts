import { createAdminClient } from '@/lib/supabase'
import { NextRequest, NextResponse } from 'next/server'

// ============================================================
// API ROUTE: /api/auth/login
// Looks up user by phone/email/username, then signs in with Supabase Auth
// ============================================================

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { phone, password } = body as { phone?: string; password?: string }

    if (!phone || !password) {
      return NextResponse.json({ error: 'أدخل رقم الجوال وكلمة المرور' }, { status: 400 })
    }

    const supabase = createAdminClient()

    // Find user by phone, email, or username
    const { data: userRow, error: lookupError } = await supabase
      .from('users')
      .select('id, email, phone, full_name, role, status, department, city')
      .or(`phone.eq.${phone.trim()},email.eq.${phone.trim().toLowerCase()},username.eq.${phone.trim()}`)
      .limit(1)
      .single()

    if (lookupError || !userRow) {
      return NextResponse.json({ error: 'رقم الجوال أو كلمة المرور غير صحيحة' }, { status: 401 })
    }

    // Check status
    if (userRow.status === 'pending_approval') {
      return NextResponse.json({ error: 'حسابك في قائمة الانتظار، بانتظار موافقة الأدمن العام' }, { status: 403 })
    }
    if (userRow.status === 'rejected') {
      return NextResponse.json({ error: 'حسابك مرفوض، تواصل مع الأدمن' }, { status: 403 })
    }
    if (userRow.status === 'suspended') {
      return NextResponse.json({ error: 'هذا الحساب موقوف. تواصل مع الإدارة' }, { status: 403 })
    }

    // Verify password with Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: userRow.email,
      password,
    })

    if (authError || !authData.user) {
      return NextResponse.json({ error: 'رقم الجوال أو كلمة المرور غير صحيحة' }, { status: 401 })
    }

    // Log activity
    await supabase.from('activity_logs').insert({
      user_id: userRow.id,
      action: 'login',
      details: `دخول ${userRow.role}`,
    })

    return NextResponse.json({
      user: {
        id: userRow.id,
        name: userRow.full_name,
        phone: userRow.phone,
        email: userRow.email,
        role: userRow.role,
        status: userRow.status,
        department: userRow.department,
        city: userRow.city,
      },
      session: authData.session,
    })
  } catch (e) {
    console.error('Login error:', e)
    return NextResponse.json({ error: 'حدث خطأ في الاتصال، حاول مرة أخرى' }, { status: 500 })
  }
}
