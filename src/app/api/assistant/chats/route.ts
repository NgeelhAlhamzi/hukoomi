import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// GET list of current user's chats (history)
export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const chats = await db.chat.findMany({
      where: { userId: me.id },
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

// POST create a new empty chat (optional - chat/route POST auto-creates if missing)
export async function POST(_req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const chat = await db.chat.create({ data: { userId: me.id, title: 'محادثة جديدة' } })
    return json({ chat: { id: chat.id, title: chat.title } })
  })
}
