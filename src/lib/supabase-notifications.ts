'use server'

import { createServerClient } from '@/lib/supabase'

// ============================================================
// NOTIFICATIONS API
// ============================================================

export async function getNotifications(userId: string) {
  const supabase = createServerClient()

  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) {
    return { notifications: [], error: 'فشل تحميل الإشعارات' }
  }

  return { notifications: data || [], error: null }
}

export async function markNotificationRead(notificationId: string) {
  const supabase = createServerClient()

  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)

  return { ok: !error }
}
