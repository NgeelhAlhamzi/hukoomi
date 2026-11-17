import { NextRequest } from 'next/server'
import type { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || !me.role.startsWith('admin_')) return jsonError('غير مصرح', 401)
    const city = req.nextUrl.searchParams.get('city')
    const serviceCode = req.nextUrl.searchParams.get('serviceCode')

    const reqWhere: Prisma.ServiceRequestWhereInput = {}
    if (city && city !== 'all') reqWhere.city = city
    if (me.role !== 'admin_general') {
      const svcs = await db.service.findMany({ where: { adminRole: me.role } })
      const codes = svcs.map((s) => s.code)
      if (codes.length === 1) reqWhere.serviceCode = codes[0]
      else if (codes.length > 1) reqWhere.serviceCode = { in: codes }
    } else if (serviceCode && serviceCode !== 'all') {
      reqWhere.serviceCode = serviceCode
    }

    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const sevenDaysAgo = new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000)

    const [users, requests, todayRequests, allRequests] = await Promise.all([
      db.user.count(),
      db.serviceRequest.count({ where: reqWhere }),
      db.serviceRequest.count({ where: { ...reqWhere, createdAt: { gte: today } } }),
      db.serviceRequest.findMany({
        where: { ...reqWhere, createdAt: { gte: sevenDaysAgo } },
        select: { createdAt: true, serviceCode: true },
      }),
    ])

    // 7-day chart data
    const chartData: { day: string; count: number }[] = []
    const dayNames = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 24 * 60 * 60 * 1000)
      const next = new Date(d.getTime() + 24 * 60 * 60 * 1000)
      const count = allRequests.filter((r) => r.createdAt >= d && r.createdAt < next).length
      chartData.push({ day: dayNames[d.getDay()], count })
    }

    // For general admin, fake-ish revenue estimate (since prices are "يتم التأكيد من المكتب")
    // Use count * avg estimate of 25000
    const revenueEstimate = todayRequests * 25000

    return json({
      stats: {
        users,
        requests,
        todayRequests,
        revenue: revenueEstimate,
      },
      chart: chartData,
    })
  })
}
