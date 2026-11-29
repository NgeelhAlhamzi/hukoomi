import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { isAdminRole, canonicalRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || !isAdminRole(me.role)) return jsonError('غير مصرح', 401)

    const city = req.nextUrl.searchParams.get('city')

    // Users count
    const { count: usersCount } = await supabase
      .from('users')
      .select('id', { count: 'exact', head: true })

    // Applications count (exclude drafts)
    let appsQuery = supabase
      .from('applications')
      .select('id', { count: 'exact', head: true })
      .neq('status', 'draft')
    const { count: requestsCount } = await appsQuery

    // Today's applications
    const todayStart = new Date()
    todayStart.setHours(0, 0, 0, 0)
    const { count: todayCount } = await supabase
      .from('applications')
      .select('id', { count: 'exact', head: true })
      .neq('status', 'draft')
      .gte('created_at', todayStart.toISOString())

    // Revenue: SUM payments.amount where status='paid' and created today
    const todayEnd = new Date()
    todayEnd.setHours(23, 59, 59, 999)
    const { data: payments } = await supabase
      .from('payments')
      .select('amount')
      .eq('status', 'paid')
      .gte('created_at', todayStart.toISOString())
      .lte('created_at', todayEnd.toISOString())
    const revenue = (payments || []).reduce((sum: number, p: { amount: number | null }) => sum + (p.amount || 0), 0)

    // 7-day chart
    const sevenDaysAgo = new Date(todayStart.getTime() - 6 * 24 * 60 * 60 * 1000)
    const { data: weekApps } = await supabase
      .from('applications')
      .select('created_at, notes')
      .neq('status', 'draft')
      .gte('created_at', sevenDaysAgo.toISOString())

    const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
    const chartData: { day: string; count: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date(todayStart.getTime() - i * 24 * 60 * 60 * 1000)
      const next = new Date(d.getTime() + 24 * 60 * 60 * 1000)
      let count = 0
      for (const a of (weekApps || [])) {
        const created = new Date(a.created_at)
        if (created >= d && created < next) {
          // Apply city filter if set
          if (city && city !== 'all') {
            try {
              const n = typeof a.notes === 'string' ? JSON.parse(a.notes) : a.notes
              if ((n as { city?: string })?.city === city) count++
            } catch { /* ignore */ }
          } else {
            count++
          }
        }
      }
      chartData.push({ day: dayNames[d.getDay()], count })
    }

    return json({
      stats: {
        users: usersCount || 0,
        requests: requestsCount || 0,
        todayRequests: todayCount || 0,
        revenue,
      },
      chart: chartData,
    })
  })
}
