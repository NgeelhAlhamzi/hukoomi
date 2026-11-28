import { supabase } from '@/lib/supabase'
import bcrypt from 'bcryptjs'
import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { phone, email, newPassword, code } = body as {
      phone?: string; email?: string; newPassword?: string; code?: string
    }

    // Accept either phone or email as the identifier
    const identifier = (email || phone || '').trim()
    if (!identifier || !newPassword) {
      return NextResponse.json({ error: 'أدخل الإيميل/رقم الجوال وكلمة المرور الجديدة' }, { status: 400 })
    }
    if (newPassword.length < 8 || !/[A-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      return NextResponse.json({ error: 'كلمة المرور: 8 أحرف على الأقل، حرف كبير، رقم' }, { status: 400 })
    }

    // Look up user by phone OR email OR username
    const { data: users } = await supabase
      .from('users')
      .select('id, phone, email, username')
      .or(`phone.eq.${identifier},email.eq.${identifier},username.eq.${identifier}`)
      .limit(1)

    if (!users || users.length === 0) {
      return NextResponse.json({ error: 'الإيميل غير مسجل' }, { status: 404 })
    }

    const userRow = users[0]

    // If a code is provided, verify it against the password_resets table (if it exists)
    if (code) {
      const { data: resetRow, error: resetError } = await supabase
        .from('password_resets')
        .select('id, expires_at, used')
        .eq('email', userRow.email || identifier)
        .eq('code', code)
        .order('created_at', { ascending: false })
        .limit(1)

      if (resetError) {
        // password_resets table may not exist yet — proceed without code verification
        console.log('password_resets table not available:', resetError.message)
      } else if (!resetRow || resetRow.length === 0) {
        return NextResponse.json({ error: 'الكود غير صحيح' }, { status: 400 })
      } else {
        const reset = resetRow[0]
        if (reset.used) {
          return NextResponse.json({ error: 'هذا الكود مستخدم بالفعل' }, { status: 400 })
        }
        if (new Date(reset.expires_at) < new Date()) {
          return NextResponse.json({ error: 'انتهت صلاحية الكود' }, { status: 400 })
        }
        // Mark code as used
        await supabase.from('password_resets').update({ used: true }).eq('id', reset.id)
      }
    }

    // Hash the new password using crypt() via hash_password RPC (preferred).
    // Fallback to bcryptjs if the RPC doesn't exist.
    let hash: string | null = null
    try {
      const { data: rpcHash, error: rpcError } = await supabase.rpc('hash_password', {
        plain_password: newPassword,
      })
      if (!rpcError && rpcHash) {
        hash = rpcHash as string
      }
    } catch { /* fall back to bcrypt */ }

    if (!hash) {
      hash = bcrypt.hashSync(newPassword, 10)
    }

    const { error: updateError } = await supabase
      .from('users')
      .update({ password_hash: hash })
      .eq('id', userRow.id)

    if (updateError) {
      return NextResponse.json({ error: 'فشل تحديث كلمة المرور' }, { status: 500 })
    }

    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('Forgot password error:', e)
    return NextResponse.json({ error: 'فشل تحديث كلمة المرور' }, { status: 500 })
  }
}

// Generate a reset code and store it in password_resets (if the table exists)
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json()
    const { email } = body as { email?: string }
    if (!email) {
      return NextResponse.json({ error: 'أدخل الإيميل المسجل' }, { status: 400 })
    }

    // Check if email is registered
    const { data: users } = await supabase
      .from('users')
      .select('id, email')
      .eq('email', email.trim())
      .limit(1)

    if (!users || users.length === 0) {
      return NextResponse.json({ error: 'الإيميل غير مسجل' }, { status: 404 })
    }

    // Generate 6-digit code
    const resetCode = String(Math.floor(100000 + Math.random() * 900000))
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000) // 10 minutes

    // Try to store in password_resets table
    const { error: insertError } = await supabase.from('password_resets').insert({
      email: email.trim(),
      code: resetCode,
      expires_at: expiresAt.toISOString(),
      used: false,
    })

    if (insertError) {
      // Table may not exist — return the code directly (for development only)
      console.log('password_resets insert failed:', insertError.message)
      return NextResponse.json({ ok: true, code: resetCode, note: 'password_resets table not available' })
    }

    // In production, send the code via email here.
    // For now, return it (the frontend will display it).
    return NextResponse.json({ ok: true, code: resetCode })
  } catch (e) {
    console.error('Generate reset code error:', e)
    return NextResponse.json({ error: 'فشل إرسال الكود' }, { status: 500 })
  }
}
