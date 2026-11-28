import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// GET list of current user's/guest's chats (history)
// Reads from ai_chat_sessions + a preview (first message) from ai_chat_messages.
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    const guestSessionId = req.headers.get('x-guest-session') || ''

    if (!me && !guestSessionId) return jsonError('غير مصرح', 401)

    let query = supabase
      .from('ai_chat_sessions')
      .select('id, title, user_id, guest_session_id, created_at, updated_at')
      .order('updated_at', { ascending: false })

    if (me) {
      query = query.eq('user_id', me.id)
    } else {
      query = query.eq('guest_session_id', guestSessionId)
    }

    const { data: sessions, error } = await query

    if (error) {
      console.error('assistant/chats GET error:', error.message)
      return jsonError('فشل تحميل المحادثات', 500)
    }

    const sessionList = sessions || []

    // Fetch the first message of each session to use as a preview.
    const chats = await Promise.all(
      sessionList.map(async (s) => {
        const { data: firstMsg } = await supabase
          .from('ai_chat_messages')
          .select('content')
          .eq('session_id', s.id)
          .order('created_at', { ascending: true })
          .limit(1)
          .maybeSingle()

        return {
          id: s.id,
          title: s.title,
          createdAt: new Date(s.created_at).toISOString(),
          updatedAt: new Date(s.updated_at || s.created_at).toISOString(),
          preview: firstMsg?.content?.slice(0, 60) || '',
        }
      })
    )

    return json({ chats })
  })
}

// POST create a new empty chat session in ai_chat_sessions
export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    const guestSessionId = req.headers.get('x-guest-session') || ''
    if (!me && !guestSessionId) return jsonError('غير مصرح', 401)

    const { data: chat, error } = await supabase
      .from('ai_chat_sessions')
      .insert({
        user_id: me ? me.id : null,
        guest_session_id: me ? null : guestSessionId,
        title: 'محادثة جديدة',
      })
      .select('id, title')
      .single()

    if (error || !chat) {
      console.error('assistant/chats POST insert error:', error?.message)
      return jsonError('فشل إنشاء المحادثة', 500)
    }

    return json({ chat: { id: chat.id, title: chat.title } })
  })
}
