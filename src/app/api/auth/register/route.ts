import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword, generateToken, setSessionCookie, validatePassword } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const body = await req.json()
    const { name, idNumber, phone, email, city, password, confirmPassword } = body as {
      name?: string; idNumber?: string; phone?: string; email?: string; city?: string; password?: string; confirmPassword?: string
    }

    if (!name || !phone || !city || !password) {
      return jsonError('كل الحقول مطلوبة')
    }
    if (confirmPassword !== password) {
      return jsonError('كلمتا المرور غير متطابقتين')
    }
    const pwdErr = validatePassword(password)
    if (pwdErr) return jsonError(pwdErr)

    const validCities = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين']
    if (!validCities.includes(city)) return jsonError('اختر محافظة صحيحة')

    // Unique phone check
    const existing = await db.user.findUnique({ where: { phone: phone.trim() } })
    if (existing) {
      return jsonError('هذا الرقم مسجل مسبقاً، سجل دخول أو استخدم رقم ثاني', 409)
    }

    // New citizens go to approval queue - status pending_approval
    const user = await db.user.create({
      data: {
        name: name.trim(),
        phone: phone.trim(),
        email: email?.trim() || null,
        idNumber: idNumber?.trim() || null,
        city,
        role: 'citizen',
        passwordHash: hashPassword(password),
        status: 'pending_approval',
        notificationsEnabled: true,
      },
    })

    const token = generateToken(user.id)
    await setSessionCookie(token)

    // Migrate guest chats to the new user account (Section 3 - chats persist forever)
    const guestSessionId = req.headers.get('x-guest-session') || ''
    if (guestSessionId) {
      await db.chat.updateMany({
        where: { guestSessionId },
        data: { userId: user.id, guestSessionId: null },
      })
    }

    await db.activityLog.create({
      data: { userId: user.id, action: 'register', details: 'تسجيل مواطن جديد - بانتظار الموافقة' },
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
