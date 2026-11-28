import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { canonicalRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)

    // Fetch audit logs with user full_name via a separate query (no FK join in Supabase)
    const { data: logs, error } = await supabase
      .from('audit_logs')
      .select('id, user_id, action, details, created_at')
      .order('created_at', { ascending: false })
      .limit(100)

    if (error) {
      console.error('admin/activity GET error:', error.message)
      return jsonError('فشل تحميل السجل', 500)
    }

    // Collect unique user_ids and fetch their names
    const userIds = [...new Set((logs || []).map((l: Record<string, unknown>) => l.user_id).filter(Boolean))] as string[]
    const userMap = new Map<string, string>()
    if (userIds.length > 0) {
      const { data: users } = await supabase
        .from('users')
        .select('id, full_name')
        .in('id', userIds)
      for (const u of (users || [])) {
        userMap.set(u.id, u.full_name)
      }
    }

    return json({
      logs: (logs || []).map((l: Record<string, unknown>) => ({
        id: l.id,
        userName: userMap.get(l.user_id as string) ?? 'النظام',
        action: l.action,
        details: l.details,
        createdAt: l.created_at ? new Date(l.created_at as string).toISOString() : new Date().toISOString(),
      })),
    })
  })
}
