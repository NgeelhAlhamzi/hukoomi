import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { canonicalRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const logs = await db.activityLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { user: { select: { name: true } } },
    })
    return json({
      logs: logs.map((l) => ({
        id: l.id,
        userName: l.user?.name ?? 'النظام',
        action: l.action,
        details: l.details,
        createdAt: l.createdAt.toISOString(),
      })),
    })
  })
}
