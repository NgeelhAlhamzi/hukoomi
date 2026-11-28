import { supabase } from '@/lib/supabase'
import { NextRequest, NextResponse } from 'next/server'

// GET admin stats: users count, applications count, payments sum
export async function GET(req: NextRequest) {
  try {
    const all = req.nextUrl.searchParams.get('all')
    if (all !== 'true') {
      return NextResponse.json({ error: 'غير مصرح' }, { status: 401 })
    }

    const [usersRes, appsRes, paymentsRes] = await Promise.all([
      supabase.from('users').select('id', { count: 'exact', head: true }),
      supabase.from('applications').select('id', { count: 'exact', head: true }),
      supabase.from('payments').select('amount'),
    ])

    const totalRevenue = (paymentsRes.data || []).reduce((sum, p: { amount: number }) => sum + Number(p.amount), 0)

    return NextResponse.json({
      stats: {
        users: usersRes.count || 0,
        applications: appsRes.count || 0,
        revenue: totalRevenue,
      },
    })
  } catch {
    return NextResponse.json({ stats: { users: 0, applications: 0, revenue: 0 } })
  }
}
