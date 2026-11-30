import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { canonicalRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

// GET guest visit stats (general admin only)
// Counts actual guest visits from audit_logs where action='guest_visit'
export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || (canonicalRole(me.role) !== 'admin_general' && me.role !== 'super_admin')) {
      return jsonError('غير مصرح', 401)
    }

    // Total guest visits
    const { count: totalVisits } = await supabase
      .from('audit_logs')
      .select('id', { count: 'exact', head: true })
      .eq('action', 'guest_visit')

    // Today's guest visits
    const todayStart = new Date()
    todayStart.setHours(0, 0, 0, 0)
    const { count: todayVisits } = await supabase
      .from('audit_logs')
      .select('id', { count: 'exact', head: true })
      .eq('action', 'guest_visit')
      .gte('created_at', todayStart.toISOString())

    // Top page (from details JSON)
    const { data: recentVisits } = await supabase
      .from('audit_logs')
      .select('details')
      .eq('action', 'guest_visit')
      .gte('created_at', todayStart.toISOString())
      .limit(100)

    let topPage = '—'
    if (recentVisits && recentVisits.length > 0) {
      const pageCounts: Record<string, number> = {}
      for (const v of recentVisits) {
        try {
          const d = JSON.parse((v as { details: string }).details || '{}')
          const page = (d as { page?: string }).page || '/'
          pageCounts[page] = (pageCounts[page] || 0) + 1
        } catch { /* ignore */ }
      }
      const sorted = Object.entries(pageCounts).sort((a, b) => b[1] - a[1])
      if (sorted.length > 0) topPage = sorted[0][0]
    }

    // Recent visits list (last 10)
    const { data: recentList } = await supabase
      .from('audit_logs')
      .select('id, details, created_at')
      .eq('action', 'guest_visit')
      .order('created_at', { ascending: false })
      .limit(10)

    const visits = (recentList || []).map((v: { id: string; details: string | null; created_at: string }) => {
      let city: string | null = null
      let page = '/'
      try {
        const d = JSON.parse(v.details || '{}')
        city = (d as { city?: string }).city || null
        page = (d as { page?: string }).page || '/'
      } catch { /* ignore */ }
      return {
        id: v.id,
        city,
        page,
        createdAt: v.created_at,
      }
    })

    return json({
      totalVisits: totalVisits || 0,
      todayVisits: todayVisits || 0,
      topPage,
      visits,
    })
  })
}
