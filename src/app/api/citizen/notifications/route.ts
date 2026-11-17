import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const notifications = await db.notification.findMany({
      where: { userId: me.id },
      orderBy: { createdAt: 'desc' },
    })
    return json({
      notifications: notifications.map((n) => ({
        id: n.id, title: n.title, body: n.body, type: n.type, read: n.read, createdAt: n.createdAt.toISOString(),
      })),
    })
  })
}

export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { notificationId, markAllRead, toggleEnabled } = body as {
      notificationId?: string; markAllRead?: boolean; toggleEnabled?: boolean
    }
    if (typeof toggleEnabled === 'boolean') {
      await db.user.update({ where: { id: me.id }, data: { notificationsEnabled: toggleEnabled } })
      return json({ ok: true, notificationsEnabled: toggleEnabled })
    }
    if (markAllRead) {
      await db.notification.updateMany({ where: { userId: me.id, read: false }, data: { read: true } })
      return json({ ok: true })
    }
    if (notificationId) {
      await db.notification.update({ where: { id: notificationId }, data: { read: true } })
      return json({ ok: true })
    }
    return jsonError('حدد إشعار')
  })
}
