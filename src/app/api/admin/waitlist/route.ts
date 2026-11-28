import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { canonicalRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

// GET list of pending-approval accounts (general admin only)
export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const pending = await db.user.findMany({
      where: { status: 'pending_approval' },
      orderBy: { createdAt: 'desc' },
      select: { id: true, name: true, phone: true, idNumber: true, city: true, createdAt: true },
    })
    return json({
      pending: pending.map((u) => ({
        id: u.id,
        name: u.name,
        phone: u.phone,
        idNumber: u.idNumber,
        city: u.city,
        createdAt: u.createdAt.toISOString(),
      })),
      count: pending.length,
    })
  })
}

// PATCH approve/reject a pending account
export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { userId, action } = body as { userId?: string; action?: string }
    if (!userId || !action) return jsonError('حدد المستخدم والإجراء')
    if (action !== 'approve' && action !== 'reject') return jsonError('إجراء غير صحيح')

    const target = await db.user.findUnique({ where: { id: userId } })
    if (!target) return jsonError('المستخدم غير موجود', 404)
    if (target.status !== 'pending_approval') return jsonError('هذا الحساب ليس في الانتظار', 400)

    const newStatus = action === 'approve' ? 'active' : 'rejected'
    await db.user.update({ where: { id: userId }, data: { status: newStatus } })

    if (action === 'approve') {
      await db.notification.create({
        data: { userId, title: 'تم قبول حسابك', body: 'أهلاً بك في حكومي، ابدأ طلبك الآن.', type: 'info' },
      })
    }

    await db.activityLog.create({
      data: { userId: me.id, action: `user_${action}`, details: `${action === 'approve' ? 'قبول' : 'رفض'} حساب ${target.name}` },
    })
    return json({ ok: true, status: newStatus })
  })
}
