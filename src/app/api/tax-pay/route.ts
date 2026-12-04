import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { isAdminRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

const TAX_SERVICE_ID = 'd322a7de-5995-487d-86eb-fc6b1b19d2e8'

// Tax rates
const TAX_RATES: Record<string, number> = {
  'دخل': 0.15,   // 15% income tax
  'مبيعات': 0.05, // 5% sales tax
  'عقار': 0.02,   // 2% property tax
}

// GET — citizen sees their own tax payments; admin sees all
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    let query = supabase
      .from('applications')
      .select('id, tracking_number, user_id, status, notes, form_data, created_at')
      .eq('service_id', TAX_SERVICE_ID)
      .order('created_at', { ascending: false })

    if (!isAdminRole(me.role)) {
      query = query.eq('user_id', me.id)
    }

    const { data, error } = await query.limit(100)
    if (error) return json({ payments: [] })

    const payments = (data || []).map((r: Record<string, unknown>) => {
      const fd = (r.form_data as Record<string, unknown>) || {}
      return {
        id: r.id as string,
        trackingNumber: r.tracking_number as string,
        taxNumber: (fd.taxNumber as string) || '',
        taxpayerName: (fd.taxpayerName as string) || '',
        taxType: (fd.taxType as string) || '',
        taxYear: (fd.taxYear as string) || '',
        amountDueYer: (fd.amountDueYer as number) || 0,
        amountPaidYer: (fd.amountPaidYer as number) || 0,
        status: r.status as string, // pending / paid
        city: (fd.city as string) || '',
        adminNote: (r.notes as string) || '',
        createdAt: r.created_at as string,
      }
    })

    return json({ payments })
  })
}

// POST — citizen creates a tax payment request
export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    const body = await req.json()
    const { taxNumber, taxpayerName, taxType, taxYear, amountDueYer, city } = body as {
      taxNumber?: string; taxpayerName?: string; taxType?: string
      taxYear?: string; amountDueYer?: number; city?: string
    }
    if (!taxNumber || !taxType || !taxYear || !city) {
      return jsonError('الرقم الضريبي ونوع الضريبة والسنة والمدينة مطلوبة', 400)
    }

    // Calculate amount if not provided
    const rate = TAX_RATES[taxType] || 0
    const calculatedAmount = amountDueYer || 0

    const formData = {
      serviceType: 'tax',
      taxNumber, taxpayerName: taxpayerName || me.name,
      taxType, taxYear, amountDueYer: calculatedAmount,
      amountPaidYer: 0, city, rate,
    }

    const { data, error } = await supabase
      .from('applications')
      .insert({
        user_id: me.id,
        service_id: TAX_SERVICE_ID,
        service_title: 'سداد الضرائب',
        applicant_name: taxpayerName || me.name,
        phone: me.phone,
        status: 'pending',
        notes: `ضريبة ${taxType} - ${taxYear}`,
        form_data: formData,
      })
      .select('id, tracking_number')
      .single()

    if (error || !data) return jsonError('فشل حفظ الطلب', 500)
    return json({ ok: true, id: data.id, trackingNumber: data.tracking_number, amountDue: calculatedAmount })
  })
}

// PATCH — citizen pays or admin confirms
export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    const { paymentId, action } = await req.json() as { paymentId?: string; action?: string }
    if (!paymentId || !action) return jsonError('حدد الطلب والإجراء', 400)

    const { data: app } = await supabase
      .from('applications')
      .select('id, status, form_data')
      .eq('id', paymentId)
      .limit(1)
    if (!app || app.length === 0) return jsonError('الطلب غير موجود', 404)
    const row = app[0] as { id: string; status: string; form_data: Record<string, unknown> | null }
    const fd = { ...(row.form_data || {}) }

    if (action === 'pay') {
      // Citizen pays — status -> paid, amountPaid = amountDue
      fd.amountPaidYer = fd.amountDueYer || 0
      const { error } = await supabase
        .from('applications')
        .update({ status: 'paid', form_data: fd, updated_at: new Date().toISOString() })
        .eq('id', paymentId)
      if (error) return jsonError('فشل التحديث', 500)
      return json({ ok: true, status: 'paid' })
    }

    if (action === 'confirm') {
      // Admin confirms payment
      if (!isAdminRole(me.role)) return jsonError('ممنوع', 403)
      const { error } = await supabase
        .from('applications')
        .update({ status: 'paid', updated_at: new Date().toISOString() })
        .eq('id', paymentId)
      if (error) return jsonError('فشل التحديث', 500)
      return json({ ok: true, status: 'paid' })
    }

    return jsonError('إجراء غير معروف', 400)
  })
}
