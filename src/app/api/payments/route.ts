import { supabase } from '@/lib/supabase'
import { NextRequest, NextResponse } from 'next/server'

// GET payments, POST create payment
export async function GET(req: NextRequest) {
  try {
    const userId = req.nextUrl.searchParams.get('userId')
    const all = req.nextUrl.searchParams.get('all')

    let query = supabase
      .from('payments')
      .select(`
        id, application_id, user_id, amount, status, method, reference, created_at,
        applications!inner(tracking_number, services!inner(name))
      `)
      .order('created_at', { ascending: false })

    if (all !== 'true' && userId) {
      query = query.eq('user_id', userId)
    }

    const { data } = await query
    return NextResponse.json({ payments: data || [] })
  } catch {
    return NextResponse.json({ payments: [] })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { applicationId, userId, amount, method, reference } = body as {
      applicationId?: string; userId?: string; amount?: number; method?: string; reference?: string
    }

    if (!applicationId || !userId) {
      return NextResponse.json({ error: 'بيانات ناقصة' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('payments')
      .insert({
        application_id: applicationId,
        user_id: userId,
        amount: amount || 0,
        status: 'paid',
        method: method || 'cash',
        reference: reference || null,
      })
      .select('id')
      .single()

    if (error) {
      return NextResponse.json({ error: 'فشل تسجيل الدفع' }, { status: 500 })
    }

    return NextResponse.json({ ok: true, paymentId: data.id })
  } catch {
    return NextResponse.json({ error: 'فشل تسجيل الدفع' }, { status: 500 })
  }
}
