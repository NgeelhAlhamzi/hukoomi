import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import bcrypt from 'bcryptjs'
import { getCurrentUser, validatePassword } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { oldPassword, newPassword } = body as { oldPassword?: string; newPassword?: string }
    if (!oldPassword || !newPassword) return jsonError('أدخل كلمة المرور القديمة والجديدة')
    const pwdErr = validatePassword(newPassword)
    if (pwdErr) return jsonError(pwdErr)

    // Fetch the user's current password_hash from Supabase
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id, password_hash')
      .eq('id', me.id)
      .single()
    if (userError || !user) return jsonError('المستخدم غير موجود', 404)

    // Verify old password (try crypt first, then bcrypt fallback)
    let oldValid = false
    try {
      const { data: rpcResult } = await supabase.rpc('check_login', {
        input_password: oldPassword,
        input_hash: user.password_hash,
      })
      if (rpcResult === true) oldValid = true
    } catch { /* fall through to bcrypt */ }
    if (!oldValid && user.password_hash && /^\$2[aby]\$/.test(user.password_hash)) {
      try { oldValid = bcrypt.compareSync(oldPassword, user.password_hash) } catch { /* ignore */ }
    }

    if (!oldValid) {
      return jsonError('كلمة المرور القديمة غلط', 400)
    }

    // Hash the new password (try crypt RPC first, then bcrypt fallback)
    let newHash: string | null = null
    try {
      const { data: rpcHash } = await supabase.rpc('hash_password', {
        plain_password: newPassword,
      })
      if (rpcHash) newHash = rpcHash as string
    } catch { /* fall through */ }
    if (!newHash) newHash = bcrypt.hashSync(newPassword, 10)

    const { error: updateError } = await supabase
      .from('users')
      .update({ password_hash: newHash })
      .eq('id', user.id)

    if (updateError) {
      return jsonError('فشل تحديث كلمة المرور', 500)
    }

    try {
      await supabase.from('audit_logs').insert({
        user_id: user.id,
        action: 'password_change',
        details: 'تغيير كلمة المرور من اللوحة',
      })
    } catch { /* ignore */ }

    return json({ ok: true, message: 'تم تغيير كلمة المرور بنجاح' })
  })
}
