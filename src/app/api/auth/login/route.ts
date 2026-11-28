import { createAdminClient } from '@/lib/supabase'
import { NextRequest, NextResponse } from 'next/server'

// ============================================================
// API ROUTE: /api/auth/login
// 1. Look up user in public.users by phone or username
// 2. Get their real email from the database
// 3. Sign in with Supabase Auth using that email + password
// ============================================================

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { phone, password } = body as { phone?: string; password?: string }

    if (!phone || !password) {
      return NextResponse.json({ error: 'أدخل رقم الجوال وكلمة المرور' }, { status: 400 })
    }

    const supabase = createAdminClient()
    const identifier = phone.trim()

    // Step 1: Find user in public.users by phone or username
    // Try phone first, then username
    let userRow: { id: string; email: string; phone: string; full_name: string; role: string; status: string; department: string | null; city: string } | null = null

    // Try by phone
    const { data: byPhone } = await supabase
      .from('users')
      .select('id, email, phone, full_name, role, status, department, city')
      .eq('phone', identifier)
      .limit(1)

    if (byPhone && byPhone.length > 0) {
      userRow = byPhone[0]
    } else {
      // Try by username
      const { data: byUsername } = await supabase
        .from('users')
        .select('id, email, phone, full_name, role, status, department, city')
        .eq('username', identifier)
        .limit(1)

      if (byUsername && byUsername.length > 0) {
        userRow = byUsername[0]
      }
    }

    if (!userRow) {
      return NextResponse.json({ error: 'رقم الجوال أو كلمة المرور غير صحيحة' }, { status: 401 })
    }

    // Step 2: Check account status
    if (userRow.status === 'pending_approval') {
      return NextResponse.json({ error: 'حسابك في قائمة الانتظار، بانتظار موافقة الأدمن العام' }, { status: 403 })
    }
    if (userRow.status === 'suspended') {
      return NextResponse.json({ error: 'هذا الحساب موقوف. تواصل مع الإدارة' }, { status: 403 })
    }

    // Step 3: Sign in with Supabase Auth using the REAL email from the database
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email: userRow.email,
      password,
    })

    if (authError || !authData.user) {
      return NextResponse.json({ error: 'رقم الجوال أو كلمة المرور غير صحيحة' }, { status: 401 })
    }

    // Step 4: Return user data (NO email exposed to frontend)
    return NextResponse.json({
      user: {
        id: userRow.id,
        name: userRow.full_name,
        phone: userRow.phone,
        role: userRow.role,
        status: userRow.status,
        department: userRow.department,
        city: userRow.city,
      },
    })
  } catch (e) {
    console.error('Login error:', e)
    return NextResponse.json({ error: 'رقم الجوال أو كلمة المرور غير صحيحة' }, { status: 401 })
  }
}
