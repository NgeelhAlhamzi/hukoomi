import { supabase } from '@/lib/supabase'
import { NextRequest, NextResponse } from 'next/server'

// GET applications
export async function GET(req: NextRequest) {
  try {
    const userId = req.nextUrl.searchParams.get('userId')
    const department = req.nextUrl.searchParams.get('department')
    const all = req.nextUrl.searchParams.get('all')

    let query = supabase
      .from('applications')
      .select(`
        id, tracking_number, user_id, service_id, status, form_data, notes,
        created_at, updated_at,
        services!inner(id, name, code, price, department, duration, icon),
        users!inner(full_name, phone, username)
      `)
      .order('created_at', { ascending: false })

    if (all === 'true') {
      // super_admin sees all
    } else if (department) {
      query = query.eq('services.department', department)
    } else if (userId) {
      query = query.eq('user_id', userId)
    }

    const { data, error } = await query

    if (error) {
      return NextResponse.json({ applications: [], error: error.message })
    }

    return NextResponse.json({ applications: data || [] })
  } catch {
    return NextResponse.json({ applications: [], error: 'فشل تحميل الطلبات' })
  }
}

// POST create application
export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { userId, serviceId, formData, isDraft } = body as {
      userId?: string; serviceId?: string; formData?: Record<string, unknown>; isDraft?: boolean
    }

    if (!userId || !serviceId) {
      return NextResponse.json({ error: 'بيانات ناقصة' }, { status: 400 })
    }

    const year = new Date().getFullYear()
    const random = Math.random().toString(36).slice(2, 6).toUpperCase()
    const trackingNumber = `HUK-${year}-${random}`

    const { data, error } = await supabase
      .from('applications')
      .insert({
        tracking_number: trackingNumber,
        user_id: userId,
        service_id: serviceId,
        status: isDraft ? 'draft' : 'pending',
        form_data: formData || {},
      })
      .select('id, tracking_number')
      .single()

    if (error || !data) {
      return NextResponse.json({ error: 'فشل حفظ الطلب' }, { status: 500 })
    }

    if (!isDraft) {
      await supabase.from('notifications').insert({
        user_id: userId,
        title: 'تم استلام طلبك',
        message: `طلب رقم ${trackingNumber} قيد المراجعة`,
        type: 'info',
      })
      await supabase.from('application_status_history').insert({
        application_id: data.id,
        status: 'pending',
        notes: 'تم إنشاء الطلب',
      })
    }

    return NextResponse.json({ ok: true, id: data.id, trackingNumber: data.tracking_number })
  } catch {
    return NextResponse.json({ error: 'فشل حفظ الطلب' }, { status: 500 })
  }
}

// PATCH update status
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json()
    const { applicationId, status, notes, changedBy } = body as {
      applicationId?: string; status?: string; notes?: string; changedBy?: string
    }

    if (!applicationId || !status) {
      return NextResponse.json({ error: 'بيانات ناقصة' }, { status: 400 })
    }

    const validStatuses = ['draft', 'pending', 'under_review', 'approved', 'rejected', 'completed']
    if (!validStatuses.includes(status)) {
      return NextResponse.json({ error: 'حالة غير صحيحة' }, { status: 400 })
    }

    const { error } = await supabase
      .from('applications')
      .update({ status, notes: notes || null, updated_at: new Date().toISOString() })
      .eq('id', applicationId)

    if (error) {
      return NextResponse.json({ error: 'فشل تحديث الحالة' }, { status: 500 })
    }

    await supabase.from('application_status_history').insert({
      application_id: applicationId,
      status,
      changed_by: changedBy || null,
      notes: notes || null,
    })

    const { data: app } = await supabase
      .from('applications')
      .select('user_id, tracking_number')
      .eq('id', applicationId)
      .single()

    if (app) {
      const labels: Record<string, string> = {
        pending: 'قيد المراجعة', under_review: 'قيد المعالجة', approved: 'تم القبول',
        rejected: 'تم الرفض', completed: 'تم الإنجاز',
      }
      await supabase.from('notifications').insert({
        user_id: app.user_id,
        title: `تحديث طلب ${app.tracking_number}`,
        message: `حالة طلبك: ${labels[status] || status}${notes ? ' - ' + notes : ''}`,
        type: status === 'rejected' ? 'rejected' : 'info',
      })
    }

    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: 'فشل تحديث الحالة' }, { status: 500 })
  }
}
