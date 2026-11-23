import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// GET vote count (public)
export async function GET() {
  return handleApiError(async () => {
    const total = await db.vote.count()
    const target = 10000
    const me = await getCurrentUser()
    let myVote = false
    if (me) {
      const existing = await db.vote.findUnique({ where: { userId: me.id } })
      myVote = !!existing
    }
    return json({ total, target, percent: Math.round((total / target) * 100), myVote })
  })
}

// POST vote (requires auth)
export async function POST(_req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    const existing = await db.vote.findUnique({ where: { userId: me.id } })
    if (existing) {
      return jsonError('انت صوّتت من قبل، شكراً لك', 409)
    }

    const vote = await db.vote.create({
      data: { userId: me.id, phone: me.phone, city: me.city },
    })
    const total = await db.vote.count()
    return json({ ok: true, total, number: total })
  })
}
