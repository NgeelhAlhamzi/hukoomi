import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const cards = await db.walletCard.findMany({ where: { userId: me.id } })
    return json({
      cards: cards.map((c) => ({
        id: c.id, type: c.type, name: c.name, number: c.number, expiry: c.expiry, extra: c.extra,
      })),
    })
  })
}
