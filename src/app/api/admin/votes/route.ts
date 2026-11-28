import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { canonicalRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

// ============================================================
// Votes stats (general admin only)
// ------------------------------------------------------------
// Supabase `votes` columns (verified via src/lib/supabase-misc.ts):
//   id, user_id, device_id, phone, voter_type, city
// (no created_at column exposed — we fall back to "now" in the
//  response so the frontend's existing shape is preserved.)
// No FK join in Supabase — we fetch user names separately.
// ============================================================

export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)

    const { data: votes, error } = await supabase
      .from('votes')
      .select('*')
      .limit(20)

    if (error) {
      console.error('admin/votes GET error:', error.message)
      return jsonError('فشل تحميل الأصوات', 500)
    }

    const rows = (votes || []) as Record<string, unknown>[]
    const total = rows.length
    const userVotes = rows.filter((v) => v.voter_type === 'user').length
    const guestVotes = rows.filter((v) => v.voter_type === 'guest').length
    const target = 10000

    // Fetch user names for registered voters in one separate query.
    const userIds = [
      ...new Set(rows.map((v) => v.user_id).filter(Boolean)),
    ] as string[]
    const userMap = new Map<string, string>()
    if (userIds.length > 0) {
      const { data: users } = await supabase
        .from('users')
        .select('id, full_name')
        .in('id', userIds)
      for (const u of (users || []) as { id: string; full_name: string }[]) {
        userMap.set(u.id, u.full_name)
      }
    }

    return json({
      total,
      userVotes,
      guestVotes,
      target,
      percent: Math.round((total / target) * 100),
      recent: rows.map((v) => ({
        id: v.id,
        name:
          v.voter_type === 'guest'
            ? 'ضيف'
            : userMap.get(v.user_id as string) || '—',
        city: v.city || '—',
        createdAt: v.created_at
          ? new Date(v.created_at as string).toISOString()
          : new Date().toISOString(),
      })),
    })
  })
}
