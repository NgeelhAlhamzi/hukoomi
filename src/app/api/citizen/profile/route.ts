import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { name, city, idNumber, deleteAccount } = body as {
      name?: string; city?: string; idNumber?: string; deleteAccount?: boolean
    }
    if (deleteAccount) {
      await db.user.update({ where: { id: me.id }, data: { status: 'suspended' } })
      await db.activityLog.create({
        data: { userId: me.id, action: 'account_delete', details: 'طلب حذف الحساب' },
      })
      return json({ ok: true, message: 'تم تعطيل حسابك. تواصل مع الدعم لاستكمال الحذف.' })
    }
    if (!name || !city) return jsonError('الاسم والمدينة مطلوبة')
    const validCities = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز']
    if (!validCities.includes(city)) return jsonError('مدينة غير صحيحة')
    const updated = await db.user.update({
      where: { id: me.id },
      data: { name, city, idNumber: idNumber || null },
    })
    await db.activityLog.create({
      data: { userId: me.id, action: 'profile_update', details: 'تحديث البيانات الشخصية' },
    })
    return json({
      ok: true,
      user: {
        id: updated.id, name: updated.name, phone: updated.phone, idNumber: updated.idNumber,
        city: updated.city, role: updated.role, status: updated.status, notificationsEnabled: updated.notificationsEnabled,
      },
    })
  })
}
