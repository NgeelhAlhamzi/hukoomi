import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser, hashPassword, verifyPassword, validatePassword } from '@/lib/auth'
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

    const user = await db.user.findUnique({ where: { id: me.id } })
    if (!user) return jsonError('المستخدم غير موجود', 404)
    if (!verifyPassword(oldPassword, user.passwordHash)) {
      return jsonError('كلمة المرور القديمة غلط', 400)
    }
    await db.user.update({
      where: { id: user.id },
      data: { passwordHash: hashPassword(newPassword) },
    })
    await db.activityLog.create({
      data: { userId: user.id, action: 'password_change', details: 'تغيير كلمة المرور من اللوحة' },
    })
    return json({ ok: true, message: 'تم تغيير كلمة المرور بنجاح' })
  })
}
