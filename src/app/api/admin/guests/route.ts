import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { canonicalRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

// GET guest visit stats (general admin only) - auto-deletes visits older than 30 days
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)

    // Auto-delete visits older than 30 days
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
    await db.guestVisit.deleteMany({ where: { createdAt: { lt: thirtyDaysAgo } } })

    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const totalVisits = await db.guestVisit.count()
    const todayVisits = await db.guestVisit.count({ where: { entryTime: { gte: today } } })

    // Most opened service/page across all visits
    const allVisits = await db.guestVisit.findMany({ select: { pages: true } })
    const pageCounts: Record<string, number> = {}
    for (const v of allVisits) {
      let pages: string[] = []
      try { pages = JSON.parse(v.pages || '[]') } catch { pages = [] }
      for (const p of pages) {
        pageCounts[p] = (pageCounts[p] || 0) + 1
      }
    }
    const topPage = Object.entries(pageCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '—'

    const recent = await db.guestVisit.findMany({
      orderBy: { entryTime: 'desc' },
      take: 50,
    })

    return json({
      totalVisits,
      todayVisits,
      topPage,
      visits: recent.map((v) => {
        let pages: string[] = []
        try { pages = JSON.parse(v.pages || '[]') } catch { pages = [] }
        const duration = v.exitTime
          ? Math.round((v.exitTime.getTime() - v.entryTime.getTime()) / 1000)
          : null
        return {
          id: v.id,
          sessionId: v.sessionId,
          city: v.city || '—',
          pages: pages.slice(0, 5),
          duration,
          deviceType: v.deviceType || '—',
          entryTime: v.entryTime.toISOString(),
        }
      }),
    })
  })
}
