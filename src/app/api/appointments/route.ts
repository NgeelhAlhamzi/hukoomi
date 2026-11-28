import { supabase } from '@/lib/supabase'
import { NextRequest, NextResponse } from 'next/server'

// GET appointments, POST create appointment
export async function GET(req: NextRequest) {
  try {
    const userId = req.nextUrl.searchParams.get('userId')
    if (!userId) return NextResponse.json({ appointments: [] })

    const { data } = await supabase
      .from('appointments')
      .select(`
        id, application_id, user_id, office_name, appointment_date, appointment_time, status, created_at,
        applications!inner(tracking_number, services!inner(name))
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })

    return NextResponse.json({ appointments: data || [] })
  } catch {
    return NextResponse.json({ appointments: [] })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { applicationId, userId, officeName, date, time } = body as {
      applicationId?: string; userId?: string; officeName?: string; date?: string; time?: string
    }

    if (!applicationId || !userId) {
      return NextResponse.json({ error: 'بيانات ناقصة' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('appointments')
      .insert({
        application_id: applicationId,
        user_id: userId,
        office_name: officeName || null,
        appointment_date: date || null,
        appointment_time: time || null,
        status: 'scheduled',
      })
      .select('id')
      .single()

    if (error) {
      return NextResponse.json({ error: 'فشل حجز الموعد' }, { status: 500 })
    }

    return NextResponse.json({ ok: true, id: data.id })
  } catch {
    return NextResponse.json({ error: 'فشل حجز الموعد' }, { status: 500 })
  }
}
