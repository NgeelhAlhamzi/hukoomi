import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// GET votes stats (general admin only)
export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || me.role !== 'admin_general') return jsonError('غير مصرح', 401)
    const total = await db.vote.count()
    const target = 10000
    const recent = await db.vote.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { user: true },
    })
    return json({
      total,
      target,
      percent: Math.round((total / target) * 100),
      recent: recent.map((v) => ({
        id: v.id,
        name: v.user?.name || '—',
        city: v.city || '—',
        createdAt: v.createdAt.toISOString(),
      })),
    })
  })
}
