import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { isAdminRole, canonicalRole } from '@/lib/role-routing'
import { SERVICES_SEED } from '@/lib/constants'

export const runtime = 'nodejs'

// Map canonical admin role -> service codes that admin can see
function codesForRole(role: string): string[] | null {
  const r = canonicalRole(role)
  if (r === 'admin_general') return null // null = all
  if (r === 'admin_passport') return ['PASSPORT']
  if (r === 'admin_idcard') return ['ID-CARD']
  if (r === 'admin_traffic') return ['LICENSE', 'TRAFFIC']
  if (r === 'admin_business') return ['BUSINESS', 'TAX']
  return []
}

// Look up the Supabase service IDs that correspond to the given service codes
// by matching each SERVICES_SEED entry's name against services.title.
async function findServiceIdsByCodes(codes: string[]): Promise<string[]> {
  if (codes.length === 0) return []
  const seeds = SERVICES_SEED.filter((s) => codes.includes(s.code))
  const ids: string[] = []
  for (const seed of seeds) {
    const { data } = await supabase
      .from('services')
      .select('id, title')
      .ilike('title', seed.name)
      .limit(1)
      .maybeSingle()
    if (data) {
      ids.push(data.id)
    } else {
      const keyword =
        seed.code === 'PASSPORT' ? 'جواز' :
        seed.code === 'ID-CARD' ? 'بطاقة' :
        seed.code === 'LICENSE' ? 'رخصة' :
        seed.code === 'BUSINESS' ? 'تجاري' :
        seed.code === 'TRAFFIC' ? 'مخالفات' :
        seed.code === 'TAX' ? 'ضرائب' : ''
      if (keyword) {
        const { data: kwRow } = await supabase
          .from('services')
          .select('id, title')
          .ilike('title', `%${keyword}%`)
          .limit(1)
          .maybeSingle()
        if (kwRow) ids.push(kwRow.id)
      }
    }
  }
  return ids
}

function parseNotesCity(raw: unknown): string {
  if (typeof raw === 'string') {
    if (!raw) return 'المكلا'
    try {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object' && 'city' in parsed) {
        return (parsed as { city?: string }).city || 'المكلا'
      }
    } catch { /* ignore */ }
    return 'المكلا'
  }
  if (raw && typeof raw === 'object' && 'city' in raw) {
    return (raw as { city?: string }).city || 'المكلا'
  }
  return 'المكلا'
}

export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || !isAdminRole(me.role)) return jsonError('غير مصرح', 401)
    const city = req.nextUrl.searchParams.get('city')
    const serviceCode = req.nextUrl.searchParams.get('serviceCode')

    // Determine allowed service IDs for this admin (null = all)
    const roleCodes = codesForRole(me.role)
    let allowedServiceIds: string[] | null = null
    if (roleCodes !== null) {
      allowedServiceIds = await findServiceIdsByCodes(roleCodes)
    }
    // Optional serviceCode filter (frontend)
    if (serviceCode && serviceCode !== 'all') {
      const ids = await findServiceIdsByCodes([serviceCode])
      if (ids.length === 0) {
        return json({ stats: { users: 0, requests: 0, todayRequests: 0, revenue: 0 }, chart: [] })
      }
      allowedServiceIds = allowedServiceIds
        ? allowedServiceIds.filter((id) => ids.includes(id))
        : ids
    }

    const startOfToday = new Date()
    startOfToday.setHours(0, 0, 0, 0)
    const todayIso = startOfToday.toISOString()

    const sevenDaysAgo = new Date(startOfToday.getTime() - 6 * 24 * 60 * 60 * 1000)
    const sevenDaysAgoIso = sevenDaysAgo.toISOString()

    // Build the role filter: an array of allowed service IDs (or null = no filter).
    const serviceIdFilter: string[] | null = allowedServiceIds && allowedServiceIds.length > 0
      ? allowedServiceIds
      : null

    // 1) Total users (general admin only sees the full count; non-general sees same —
    //    the dashboard doesn't really differentiate. Keep total users.)
    const { count: usersCount } = await supabase
      .from('users')
      .select('id', { count: 'exact', head: true })

    // 2) Total applications (exclude drafts)
    let totalAppsQuery = supabase
      .from('applications')
      .select('id', { count: 'exact', head: true })
      .neq('status', 'draft')
    if (serviceIdFilter) totalAppsQuery = totalAppsQuery.in('service_id', serviceIdFilter)
    const { count: requestsCount } = await totalAppsQuery

    // 3) Today's applications
    let todayAppsQuery = supabase
      .from('applications')
      .select('id', { count: 'exact', head: true })
      .neq('status', 'draft')
      .gte('created_at', todayIso)
    if (serviceIdFilter) todayAppsQuery = todayAppsQuery.in('service_id', serviceIdFilter)
    const { count: todayRequestsCount } = await todayAppsQuery

    // 4) Fetch applications from the last 7 days for the chart
    let weekAppsQuery = supabase
      .from('applications')
      .select('created_at, notes')
      .neq('status', 'draft')
      .gte('created_at', sevenDaysAgoIso)
    if (serviceIdFilter) weekAppsQuery = weekAppsQuery.in('service_id', serviceIdFilter)
    const { data: weekApps, error: weekErr } = await weekAppsQuery
    if (weekErr) {
      console.error('admin/stats week fetch error:', weekErr.message)
    }

    const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
    type WeekRow = { created_at: string; notes: unknown }
    const weekRows = (weekApps || []) as WeekRow[]

    const chartData: { day: string; count: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date(startOfToday.getTime() - i * 24 * 60 * 60 * 1000)
      const next = new Date(d.getTime() + 24 * 60 * 60 * 1000)
      const dMs = d.getTime()
      const nextMs = next.getTime()
      let count = 0
      for (const row of weekRows) {
        const t = new Date(row.created_at).getTime()
        if (t >= dMs && t < nextMs) {
          // optional city filter (stored in notes JSON)
          if (city && city !== 'all') {
            if (parseNotesCity(row.notes) !== city) continue
          }
          count++
        }
      }
      chartData.push({ day: dayNames[d.getDay()], count })
    }

    // 5) Revenue — sum of service prices for completed applications.
    //    Fetch completed apps' service_ids, then look up each service's price.
    //    (No FK relationship between applications and services in Supabase, so we
    //     can't use a join — fetch service prices separately.)
    let revenueQuery = supabase
      .from('applications')
      .select('service_id')
      .eq('status', 'completed')
    if (serviceIdFilter) revenueQuery = revenueQuery.in('service_id', serviceIdFilter)
    const { data: completedApps, error: revenueErr } = await revenueQuery
    let revenue = 0
    if (revenueErr) {
      console.error('admin/stats revenue error:', revenueErr.message)
    } else {
      const rows = (completedApps || []) as Array<{ service_id: string }>
      // Collect unique service_ids and fetch their prices
      const svcIds = [...new Set(rows.map((r) => r.service_id).filter(Boolean))]
      if (svcIds.length > 0) {
        const { data: svcRows } = await supabase
          .from('services')
          .select('id, price')
          .in('id', svcIds)
        const priceMap = new Map<string, number>()
        for (const s of (svcRows || [])) {
          if (typeof s.price === 'number') priceMap.set(s.id, s.price)
        }
        for (const row of rows) {
          const price = priceMap.get(row.service_id)
          if (typeof price === 'number') revenue += price
        }
      }
    }

    // City filter — for general admin, narrow counts if a city is selected.
    // The today/total counts above are already role-filtered. If a city is selected
    // we need to filter in memory on notes.city. The week chart already does this.
    // For simplicity, if city is selected, re-fetch with notes and re-count totals.
    let finalRequestsCount = requestsCount || 0
    let finalTodayRequestsCount = todayRequestsCount || 0
    if (city && city !== 'all') {
      // Re-fetch totals with notes so we can filter by city.
      let allAppsQuery = supabase
        .from('applications')
        .select('created_at, notes')
        .neq('status', 'draft')
      if (serviceIdFilter) allAppsQuery = allAppsQuery.in('service_id', serviceIdFilter)
      const { data: allApps, error: allErr } = await allAppsQuery
      if (allErr) {
        console.error('admin/stats all-apps error:', allErr.message)
      } else {
        type AllRow = { created_at: string; notes: unknown }
        const allRows = (allApps || []) as AllRow[]
        finalRequestsCount = 0
        finalTodayRequestsCount = 0
        const todayMs = startOfToday.getTime()
        for (const row of allRows) {
          if (parseNotesCity(row.notes) !== city) continue
          finalRequestsCount++
          if (new Date(row.created_at).getTime() >= todayMs) {
            finalTodayRequestsCount++
          }
        }
      }
    }

    return json({
      stats: {
        users: usersCount || 0,
        requests: finalRequestsCount,
        todayRequests: finalTodayRequestsCount,
        revenue,
      },
      chart: chartData,
    })
  })
}
