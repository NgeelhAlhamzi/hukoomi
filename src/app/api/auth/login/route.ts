import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { verifyPassword, generateToken, setSessionCookie } from '@/lib/auth'
import { json, jsonError, handleApiError, rateLimited, recordLoginAttempt } from '@/lib/api'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const body = await req.json()
    const { phone, password } = body as { phone?: string; password?: string }
    if (!phone || !password) return jsonError('أدخل رقم الجوال وكلمة المرور')

    if (await rateLimited(phone)) {
      return jsonError('حاول بعد دقيقة', 429)
    }

    const user = await db.user.findUnique({ where: { phone: phone.trim() } })
    if (!user || !verifyPassword(password, user.passwordHash)) {
      await recordLoginAttempt(phone, false)
      return jsonError('رقم الجوال أو كلمة المرور غير صحيحة', 401)
    }
    // Approval-queue states (Section 5)
    if (user.status === 'pending_approval') {
      return jsonError('حسابك في قائمة الانتظار، بانتظار موافقة الأدمن العام', 403)
    }
    if (user.status === 'rejected') {
      return jsonError('حسابك مرفوض، تواصل مع الأدمن', 403)
    }
    if (user.status === 'suspended') {
      return jsonError('هذا الحساب موقوف. تواصل مع الإدارة', 403)
    }

    await recordLoginAttempt(phone, true)
    const token = generateToken(user.id)
    await setSessionCookie(token)
    await db.activityLog.create({
      data: { userId: user.id, action: 'login', details: `دخول ${user.role}` },
    })

    return json({
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email,
        idNumber: user.idNumber,
        city: user.city,
        role: user.role,
        status: user.status,
        notificationsEnabled: user.notificationsEnabled,
        theme: user.theme,
      },
    })
  })
}
