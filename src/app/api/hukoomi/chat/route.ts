import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { handleHukoomiMessage } from '@/lib/hukoomi-agent'
import { auditLog } from '@/lib/app-actions'

export const runtime = 'nodejs'

// POST /api/hukoomi/chat
// Body: { message: string, state: Record<string, unknown> }
// Returns: { reply: string, actions: [], state: {}, trackingNumber?: string }
// Identity comes from the JWT cookie. Guests use a guest_session_id header.
export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    const guestSessionId = req.headers.get('x-guest-session') || ''
    if (!me && !guestSessionId) return jsonError('غير مصرح', 401)

    const body = await req.json()
    const { message, state } = body as { message?: string; state?: Record<string, unknown> }
    if (!message || typeof message !== 'string') return jsonError('اكتب رسالة')

    // Save the user's message in chats
    try {
      await supabase.from('chats').insert({
        user_id: me?.id || null,
        guest_session_id: me ? null : guestSessionId,
        role: 'user',
        message,
      })
    } catch (e) {
      console.error('chats insert error:', e)
    }

    // Get the user's city from settings (if logged in)
    let city: string | undefined
    if (me) {
      try {
        const { data: cityRow } = await supabase
          .from('settings')
          .select('value')
          .eq('key', `city:${me.id}`)
          .limit(1)
        if (cityRow && cityRow.length > 0) city = cityRow[0].value as string
      } catch { /* ignore */ }
    }

    // Generate the reply
    const result = await handleHukoomiMessage(
      message,
      state || {},
      me ? { id: me.id, name: me.name, role: me.role, city } : null,
    )

    // Save the assistant's reply in chats
    try {
      await supabase.from('chats').insert({
        user_id: me?.id || null,
        guest_session_id: me ? null : guestSessionId,
        role: 'assistant',
        message: result.reply,
      })
    } catch (e) {
      console.error('chats insert error:', e)
    }

    return json(result)
  })
}

// GET /api/hukoomi/chat — list the user's/guest's chat history (grouped by date on the client)
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    const guestSessionId = req.headers.get('x-guest-session') || ''
    if (!me && !guestSessionId) return jsonError('غير مصرح', 401)

    let query = supabase
      .from('chats')
      .select('id, role, message, created_at')
      .order('created_at', { ascending: true })
      .limit(200)

    if (me) {
      query = query.eq('user_id', me.id)
    } else {
      query = query.eq('guest_session_id', guestSessionId)
    }

    const { data, error } = await query
    if (error) {
      console.error('hukoomi chat GET error:', error.message)
      return json({ messages: [] })
    }

    return json({
      messages: (data || []).map((m: { id: string; role: string; message: string; created_at: string }) => ({
        id: m.id,
        role: m.role,
        content: m.message,
        createdAt: m.created_at,
      })),
    })
  })
}

// DELETE /api/hukoomi/chat — clear the user's/guest's chat history ("محادثة جديدة")
export async function DELETE(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    const guestSessionId = req.headers.get('x-guest-session') || ''
    if (!me && !guestSessionId) return jsonError('غير مصرح', 401)

    if (me) {
      const { error } = await supabase.from('chats').delete().eq('user_id', me.id)
      if (error) return jsonError('فشل مسح المحادثة', 500)
    } else {
      const { error } = await supabase.from('chats').delete().eq('guest_session_id', guestSessionId)
      if (error) return jsonError('فشل مسح المحادثة', 500)
    }

    return json({ ok: true })
  })
}
