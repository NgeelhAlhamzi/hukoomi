import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { isAdminRole, canonicalRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

const BUSINESS_SERVICE_ID = 'a9b7c51a-db35-4e28-896e-0647c4ace567'

// GET — citizen sees their own business requests; admin sees all in their city
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    let query = supabase
      .from('applications')
      .select('id, tracking_number, user_id, status, notes, form_data, created_at, updated_at')
      .eq('service_id', BUSINESS_SERVICE_ID)
      .order('created_at', { ascending: false })

    if (!isAdminRole(me.role)) {
      query = query.eq('user_id', me.id)
    }

    const { data, error } = await query.limit(100)
    if (error) return json({ requests: [] })

    const requests = (data || []).map((r: Record<string, unknown>) => {
      const fd = (r.form_data as Record<string, unknown>) || {}
      return {
        id: r.id as string,
        trackingNumber: r.tracking_number as string,
        status: r.status as string,
        tradeName: (fd.tradeName as string) || '',
        businessType: (fd.businessType as string) || '',
        activity: (fd.activity as string) || '',
        capitalYer: (fd.capitalYer as number) || 0,
        ownerName: (fd.ownerName as string) || '',
        ownerNationalId: (fd.ownerNationalId as string) || '',
        address: (fd.address as string) || '',
        city: (fd.city as string) || '',
        rejectReason: (fd.rejectReason as string) || '',
        adminNote: (r.notes as string) || '',
        createdAt: r.created_at as string,
      }
    })

    // Admin city filter
    let filtered = requests
    if (isAdminRole(me.role) && canonicalRole(me.role) !== 'admin_general') {
      // Service admins see their city only (read from query param or use 'all')
      // For now, return all — the frontend will filter
    }

    return json({ requests: filtered })
  })
}

// POST — citizen submits a new business registration
export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    const body = await req.json()
    const { tradeName, businessType, activity, capitalYer, ownerName, ownerNationalId, address, city } = body as {
      tradeName?: string; businessType?: string; activity?: string; capitalYer?: number
      ownerName?: string; ownerNationalId?: string; address?: string; city?: string
    }
    if (!tradeName || !businessType || !activity || !ownerName || !city) {
      return jsonError('الاسم التجاري ونوع النشاط والنشاط واسم المالك والمدينة مطلوبة', 400)
    }

    // Check for duplicate trade name
    const { data: existing } = await supabase
      .from('applications')
      .select('id, tracking_number')
      .eq('service_id', BUSINESS_SERVICE_ID)
      .not('status', 'eq', 'rejected')
      .limit(100)

    const allExisting = existing || []
    for (const e of allExisting) {
      const fd = (e as Record<string, unknown>).form_data as Record<string, unknown> | null
      if (fd && (fd.tradeName as string)?.trim() === tradeName.trim()) {
        return jsonError('الاسم التجاري مكرر — اختر اسماً آخر', 409)
      }
    }

    const formData = {
      serviceType: 'business',
      tradeName, businessType, activity,
      capitalYer: capitalYer || 0,
      ownerName, ownerNationalId: ownerNationalId || '',
      address: address || '', city,
      registrationFee: 5000, publicationFee: 3000, durationDays: 10,
    }

    const { data, error } = await supabase
      .from('applications')
      .insert({
        user_id: me.id,
        service_id: BUSINESS_SERVICE_ID,
        service_title: 'سجل تجاري',
        applicant_name: ownerName,
        phone: me.phone,
        status: 'pending_review',
        notes: `سجل تجاري: ${tradeName}`,
        form_data: formData,
      })
      .select('id, tracking_number')
      .single()

    if (error || !data) return jsonError('فشل حفظ الطلب', 500)
    return json({ ok: true, id: data.id, trackingNumber: data.tracking_number })
  })
}

// PATCH — admin approves / rejects / requests correction
export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    if (!isAdminRole(me.role)) return jsonError('ممنوع', 403)

    const { requestId, action, reason, registrationNumber, appointmentDate } = await req.json() as {
      requestId?: string; action?: string; reason?: string
      registrationNumber?: string; appointmentDate?: string
    }
    if (!requestId || !action) return jsonError('حدد الطلب والإجراء', 400)

    // Load existing
    const { data: app } = await supabase
      .from('applications')
      .select('id, status, form_data')
      .eq('id', requestId)
      .limit(1)
    if (!app || app.length === 0) return jsonError('الطلب غير موجود', 404)
    const row = app[0] as { id: string; status: string; form_data: Record<string, unknown> | null }
    const fd = { ...(row.form_data || {}) }

    let newStatus = row.status
    let notes = ''
    if (action === 'approve') {
      newStatus = 'approved'
      fd.registrationNumber = registrationNumber || ''
      fd.appointmentDate = appointmentDate || ''
      notes = `تم القبول — رقم السجل: ${registrationNumber || ''} — موعد الاستلام: ${appointmentDate || ''}`
    } else if (action === 'reject') {
      newStatus = 'rejected'
      fd.rejectReason = reason || ''
      notes = `مرفوض — السبب: ${reason || ''}`
    } else if (action === 'correct') {
      newStatus = 'needs_correction'
      fd.rejectReason = reason || ''
      notes = `يطلب تعديل — السبب: ${reason || ''}`
    } else {
      return jsonError('إجراء غير معروف', 400)
    }

    const { error } = await supabase
      .from('applications')
      .update({ status: newStatus, notes, form_data: fd, updated_at: new Date().toISOString() })
      .eq('id', requestId)

    if (error) return jsonError('فشل التحديث', 500)
    return json({ ok: true, status: newStatus })
  })
}
