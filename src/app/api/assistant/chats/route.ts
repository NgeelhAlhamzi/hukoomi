import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// GET list of current user's/guest's chats (history)
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    const guestSessionId = req.headers.get('x-guest-session') || ''

    if (!me && !guestSessionId) return jsonError('غير مصرح', 401)

    const where = me ? { userId: me.id } : { guestSessionId }
    const chats = await db.chat.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      include: { messages: { orderBy: { createdAt: 'asc' }, take: 1 } },
    })
    return json({
      chats: chats.map((c) => ({
        id: c.id,
        title: c.title,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
        preview: c.messages[0]?.content?.slice(0, 60) || '',
      })),
    })
  })
}

// POST create a new empty chat
export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    const guestSessionId = req.headers.get('x-guest-session') || ''
    if (!me && !guestSessionId) return jsonError('غير مصرح', 401)

    const data: { userId?: string; guestSessionId?: string; title: string } = { title: 'محادثة جديدة' }
    if (me) data.userId = me.id
    else data.guestSessionId = guestSessionId

    const chat = await db.chat.create({ data })
    return json({ chat: { id: chat.id, title: chat.title } })
  })
}
