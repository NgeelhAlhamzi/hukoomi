import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser, hashPassword } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { canonicalRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const users = await db.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, name: true, phone: true, idNumber: true, city: true, role: true,
        status: true, notificationsEnabled: true, createdAt: true,
      },
    })
    return json({
      users: users.map((u) => ({
        id: u.id, name: u.name, phone: u.phone, idNumber: u.idNumber, city: u.city,
        role: u.role, status: u.status, notificationsEnabled: u.notificationsEnabled,
        createdAt: u.createdAt.toISOString(), passwordDisplay: 'محمية بالهاش',
      })),
    })
  })
}

export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { name, phone, role, city, password } = body as {
      name?: string; phone?: string; role?: string; city?: string; password?: string
    }
    if (!name || !phone || !role || !city || !password) return jsonError('كل الحقول مطلوبة')
    const validRoles = ['admin_passport', 'admin_idcard', 'admin_traffic', 'admin_business']
    if (!validRoles.includes(role)) return jsonError('نوع الأدمن غير صحيح')
    const validCities = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز']
    if (!validCities.includes(city)) return jsonError('مدينة غير صحيحة')
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      return jsonError('كلمة المرور: 8 أحرف على الأقل، حرف كبير، رقم')
    }
    const existing = await db.user.findUnique({ where: { phone: phone.trim() } })
    if (existing) return jsonError('هذا الرقم مسجل مسبقاً', 409)

    const user = await db.user.create({
      data: {
        name: name.trim(), phone: phone.trim(), city, role,
        passwordHash: hashPassword(password), status: 'active',
      },
    })
    await db.activityLog.create({
      data: { userId: me.id, action: 'user_create', details: `إنشاء موظف ${role} - ${user.name}` },
    })
    return json({ ok: true, user: { id: user.id, name: user.name, phone: user.phone, city: user.city, role: user.role, status: user.status } })
  })
}

export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { userId, action, newPassword } = body as { userId?: string; action?: string; newPassword?: string }
    if (!userId || !action) return jsonError('حدد المستخدم والإجراء')
    const u = await db.user.findUnique({ where: { id: userId } })
    if (!u) return jsonError('المستخدم غير موجود', 404)
    if (u.role === 'admin_general' && action !== 'change_password') {
      return jsonError('لا يمكن تعديل الأدمن العام', 403)
    }

    if (action === 'suspend') {
      await db.user.update({ where: { id: userId }, data: { status: 'suspended' } })
      await db.activityLog.create({ data: { userId: me.id, action: 'user_suspend', details: `إيقاف ${u.name}` } })
    } else if (action === 'activate') {
      await db.user.update({ where: { id: userId }, data: { status: 'active' } })
      await db.activityLog.create({ data: { userId: me.id, action: 'user_activate', details: `تفعيل ${u.name}` } })
    } else if (action === 'delete') {
      await db.user.delete({ where: { id: userId } })
      await db.activityLog.create({ data: { userId: me.id, action: 'user_delete', details: `حذف ${u.name}` } })
    } else if (action === 'change_password') {
      if (!newPassword) return jsonError('أدخل كلمة المرور الجديدة')
      if (newPassword.length < 8 || !/[A-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
        return jsonError('كلمة المرور: 8 أحرف على الأقل، حرف كبير، رقم')
      }
      await db.user.update({ where: { id: userId }, data: { passwordHash: hashPassword(newPassword) } })
      await db.activityLog.create({ data: { userId: me.id, action: 'password_change_admin', details: `تغيير كلمة مرور ${u.name}` } })
    } else {
      return jsonError('إجراء غير معروف')
    }
    return json({ ok: true })
  })
}
