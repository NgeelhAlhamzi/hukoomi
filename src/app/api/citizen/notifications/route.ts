import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// GET current user's notifications, newest first.
// public.notifications columns: id, user_id, title, message, is_read, type (default 'info'), created_at
export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    const { data, error } = await supabase
      .from('notifications')
      .select('id, title, message, type, is_read, created_at')
      .eq('user_id', me.id)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('notifications GET:', error.message)
      return json({ notifications: [] })
    }

    const notifications = (data || []).map((n: {
      id: string
      title: string
      message: string
      type: string | null
      is_read: boolean
      created_at: string
    }) => ({
      id: n.id,
      title: n.title,
      body: n.message,
      type: n.type || 'info',
      read: n.is_read,
      createdAt: n.created_at,
    }))

    return json({ notifications })
  })
}

// PATCH mark a single notification (or all) as read.
// `toggleEnabled` is no longer supported because the users table has no
// notifications_enabled column — we respond with a friendly no-op.
export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { notificationId, markAllRead, toggleEnabled } = body as {
      notificationId?: string
      markAllRead?: boolean
      toggleEnabled?: boolean
    }

    if (typeof toggleEnabled === 'boolean') {
      // No notifications_enabled column on users table - acknowledge silently.
      return json({ ok: true, notificationsEnabled: toggleEnabled })
    }

    if (markAllRead) {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', me.id)
        .eq('is_read', false)
      if (error) {
        console.error('notifications PATCH markAllRead:', error.message)
        return jsonError('فشل تحديث الإشعارات', 500)
      }
      return json({ ok: true })
    }

    if (notificationId) {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId)
        .eq('user_id', me.id)
      if (error) {
        console.error('notifications PATCH markRead:', error.message)
        return jsonError('فشل تحديث الإشعار', 500)
      }
      return json({ ok: true })
    }

    return jsonError('حدد إشعار')
  })
}
