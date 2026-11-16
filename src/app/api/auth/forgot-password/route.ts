import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword, validatePassword } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const body = await req.json()
    const { phone, newPassword } = body as { phone?: string; newPassword?: string }
    if (!phone || !newPassword) return jsonError('أدخل رقم الجوال وكلمة المرور الجديدة')
    const pwdErr = validatePassword(newPassword)
    if (pwdErr) return jsonError(pwdErr)

    const user = await db.user.findUnique({ where: { phone: phone.trim() } })
    if (!user) return jsonError('لا يوجد حساب بهذا الرقم', 404)
    if (user.role !== 'citizen') return jsonError('هذه الخدمة للمواطنين فقط', 403)

    await db.user.update({
      where: { id: user.id },
      data: { passwordHash: hashPassword(newPassword) },
    })
    await db.activityLog.create({
      data: { userId: user.id, action: 'password_reset', details: 'إعادة تعيين كلمة المرور (نسيت كلمة المرور)' },
    })
    return json({ ok: true, message: 'تم تغيير كلمة المرور بنجاح، سجل دخول الآن' })
  })
}
