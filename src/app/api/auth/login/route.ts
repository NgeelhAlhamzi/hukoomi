import { supabase } from '@/lib/supabase'
import bcrypt from 'bcryptjs'
import { generateToken, setSessionCookie } from '@/lib/auth'
import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { phone, password } = body as { phone?: string; password?: string }

    if (!phone || !password) {
      return NextResponse.json({ error: 'أدخل رقم الجوال أو اسم المستخدم وكلمة المرور' }, { status: 400 })
    }

    const identifier = phone.trim()

    // Search by phone, username, or email.
    // Note: the public.users table has these columns:
    //   id, full_name, phone, email, username, password_hash, role, is_active, created_at
    // (no `city` / `status` columns — use defaults for those in the response).
    const { data: users, error: queryError } = await supabase
      .from('users')
      .select('id, full_name, phone, email, username, password_hash, role, is_active')
      .or(`phone.eq.${identifier},username.eq.${identifier},email.eq.${identifier}`)
      .limit(1)

    if (queryError || !users || users.length === 0) {
      return NextResponse.json({ error: 'رقم الجوال أو كلمة المرور غير صحيحة' }, { status: 401 })
    }

    const userRow = users[0]

    // Block inactive accounts
    if (userRow.is_active === false) {
      return NextResponse.json({ error: 'هذا الحساب غير نشط. تواصل مع الإدارة' }, { status: 403 })
    }

    // Verify password.
    // Primary: crypt() via check_login RPC (preferred, set up by supabase-crypt-migration.sql).
    // Fallback: bcryptjs compare for legacy bcrypt-hashed accounts (so existing
    // users can still log in until their hash is migrated to crypt()).
    let valid = false

    // 1) Try crypt-based check_login RPC (preferred)
    if (!valid) {
      try {
        const { data: rpcResult, error: rpcError } = await supabase.rpc('check_login', {
          input_password: password,
          input_hash: userRow.password_hash,
        })
        if (rpcError) {
          // Function may not exist yet — that's OK, fall back to bcrypt below.
          if (!/could not find the function/i.test(rpcError.message)) {
            console.error('check_login RPC error:', rpcError.message)
          }
        }
        if (rpcResult === true) valid = true
      } catch (e) {
        console.error('check_login exception:', e)
      }
    }

    // 2) Fallback for legacy bcrypt hashes ($2a$, $2b$, $2y$ prefixes)
    if (!valid && userRow.password_hash && /^\$2[aby]\$/.test(userRow.password_hash)) {
      try {
        valid = bcrypt.compareSync(password, userRow.password_hash)
      } catch (e) {
        console.error('bcrypt compare exception:', e)
      }
    }

    if (!valid) {
      return NextResponse.json({ error: 'رقم الجوال أو كلمة المرور غير صحيحة' }, { status: 401 })
    }

    // Save user session server-side via httpOnly cookie
    const token = generateToken(userRow.id)
    await setSessionCookie(token)

    // Log activity (best-effort — audit_logs table may or may not exist)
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
        email: userRow.email,
        role: userRow.role,
        city: 'المكلا',
      },
    })
  } catch (e) {
    console.error('Login error:', e)
    return NextResponse.json({ error: 'رقم الجوال أو كلمة المرور غير صحيحة' }, { status: 401 })
  }
}
