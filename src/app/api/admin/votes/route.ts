import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { canonicalRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

// GET votes stats (general admin only) - with registered vs guest breakdown
export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const total = await db.vote.count()
    const userVotes = await db.vote.count({ where: { voterType: 'user' } })
    const guestVotes = await db.vote.count({ where: { voterType: 'guest' } })
    const target = 10000
    const recent = await db.vote.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { user: true },
    })
    return json({
      total,
      userVotes,
      guestVotes,
      target,
      percent: Math.round((total / target) * 100),
      recent: recent.map((v) => ({
        id: v.id,
        name: v.voterType === 'guest' ? 'ضيف' : (v.user?.name || '—'),
        city: v.city || '—',
        createdAt: v.createdAt.toISOString(),
      })),
    })
  })
}
