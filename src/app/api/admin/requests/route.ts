import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { isAdminRole, canonicalRole } from '@/lib/role-routing'
import { changeStatus, notifyUser, auditLog } from '@/lib/app-actions'
import { statusLabel, statusPercent, actionToStatus, type AppStatus } from '@/lib/status'

export const runtime = 'nodejs'

// Map admin role -> service titles that admin can see (per spec)
function allowedServiceTitles(role: string): string[] | null {
  const r = canonicalRole(role)
  // super_admin / admin / admin_general sees everything (including سداد الضرائب)
  if (r === 'admin_general' || r === 'admin' || role === 'super_admin' || role === 'admin') return null // null = all
  if (r === 'admin_passport') return ['جواز سفر', 'جواز']
  if (r === 'admin_idcard') return ['بطاقة شخصية', 'بطاقة']
  if (r === 'admin_traffic') return ['رخصة قيادة', 'رخصة', 'مخالفات مرور', 'مخالفات']
  if (r === 'admin_business') return ['سجل تجاري', 'سجل']
  if (r === 'tax_admin') return ['ضرائب', 'سداد الضرائب']
  return []
}

function matchesServiceTitle(appTitle: string | null, allowed: string[] | null): boolean {
  if (allowed === null) return true
  if (!appTitle) return false
  return allowed.some((t) => appTitle.includes(t))
}

// GET all requests filtered by admin's service + optional city/status
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    if (!isAdminRole(me.role)) return jsonError('ممنوع - ليس لديك صلاحية', 403)

    const city = req.nextUrl.searchParams.get('city')
    const status = req.nextUrl.searchParams.get('status')
    const search = req.nextUrl.searchParams.get('search')

    let query = supabase
      .from('applications')
      .select('id, tracking_number, user_id, service_id, service_title, applicant_name, phone, status, notes, form_data, created_at, updated_at')
      .neq('status', 'draft') // Drafts don't appear in admin's list
      .order('created_at', { ascending: false })

    if (status && status !== 'all') {
      query = query.eq('status', status)
    }

    if (search && search.trim()) {
      const s = search.trim()
      query = query.or(`tracking_number.ilike.%${s}%,applicant_name.ilike.%${s}%,phone.ilike.%${s}%`)
    }

    const { data, error } = await query.limit(200)
    if (error) {
      console.error('admin/requests GET error:', error.message)
      return jsonError('فشل تحميل الطلبات', 500)
    }

    // Filter by admin's allowed service titles
    const allowed = allowedServiceTitles(me.role)
    let rows = (data || []).filter((r: { service_title: string | null }) => matchesServiceTitle(r.service_title, allowed))

    // City filter (from form_data jsonb)
    if (city && city !== 'all') {
      rows = rows.filter((r: { form_data: unknown }) => {
        try {
          const fd = typeof r.form_data === 'object' && r.form_data ? r.form_data as Record<string, unknown> : {}
          return (fd.addressGov as string) === city || (fd.city as string) === city
        } catch {
          return false
        }
      })
    }

    return json({
      requests: rows.map((r: {
        id: string; tracking_number: string; user_id: string; service_id: string
        service_title: string | null; applicant_name: string | null; phone: string | null
        status: string; notes: string | null; form_data: Record<string, unknown> | null
        created_at: string; updated_at: string | null
      }) => {
        // Read structured data from form_data (jsonb), fall back to notes string
        const fd = (r.form_data && typeof r.form_data === 'object') ? r.form_data as Record<string, unknown> : {}
        // Extract requestType from notes string "نوع الطلب: xxx" or from form_data
        let requestType = (fd.requestType as string) || ''
        if (!requestType) {
          const notesStr = r.notes || ''
          const typeMatch = notesStr.match(/نوع الطلب:\s*(.+)/)
          if (typeMatch) requestType = typeMatch[1].trim()
        }
        return {
          id: r.id,
          trackingNumber: r.tracking_number,
          serviceId: r.service_id,
          serviceCode: '',
          serviceName: r.service_title || 'خدمة',
          city: (fd.city as string) || (fd.governorate as string) || (fd.addressGov as string) || 'المكلا',
          status: r.status,
          progress: statusPercent(r.status),
          label: statusLabel(r.status),
          rejectReason: (fd.rejectReason as string) || null,
          currentStep: statusLabel(r.status),
          paymentMethod: (fd.paymentMethod as string) || null,
          paymentReceiptUrl: null,
          paymentConfirmed: false,
          citizenName: r.applicant_name || 'مواطن',
          citizenPhone: r.phone || '',
          citizenIdNumber: null,
          requestType,
          createdAt: new Date(r.created_at).toISOString(),
          updatedAt: new Date(r.updated_at || r.created_at).toISOString(),
        }
      }),
    })
  })
}

// PATCH admin actions on request — all go through changeStatus
export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    if (!isAdminRole(me.role)) return jsonError('ممنوع - ليس لديك صلاحية', 403)

    const body = await req.json()
    const { requestId, action, rejectReason, reason, message } = body as {
      requestId?: string; action?: string; rejectReason?: string; reason?: string; message?: string
    }
    if (!requestId || !action) return jsonError('حدد الطلب والإجراء')

    // Load the application to check permission
    const { data: app, error: loadErr } = await supabase
      .from('applications')
      .select('id, tracking_number, user_id, service_title, status, notes')
      .eq('id', requestId)
      .limit(1)
    if (loadErr || !app || app.length === 0) {
      return jsonError('الطلب غير موجود', 404)
    }
    const row = app[0] as {
      id: string; tracking_number: string; user_id: string
      service_title: string | null; status: string; notes: string | null
    }

    // Permission check: non-general admin can only act on their service titles
    const allowed = allowedServiceTitles(me.role)
    if (!matchesServiceTitle(row.service_title, allowed)) {
      return jsonError('ممنوع - ليس لديك صلاحية على هذا الطلب', 403)
    }

    // Handle message action separately (no status change)
    if (action === 'message') {
      if (!message) return jsonError('اكتب الرسالة')
      try {
        await supabase.from('support_messages').insert({
          user_id: row.user_id,
          message: `رد بخصوص طلب ${row.tracking_number}: ${message}`,
          reply: message,
        })
      } catch (e) {
        console.error('support_messages insert error:', e)
      }
      await notifyUser(row.user_id, 'رسالة من الإدارة', message.slice(0, 200))
      await auditLog(me.id, 'admin_message', `رسالة لطلب ${row.tracking_number}: ${message.slice(0, 100)}`)
      return json({ ok: true })
    }

    // Handle confirm_payment separately (also updates payments table)
    if (action === 'confirm_payment') {
      // Find the payment for this application
      const { data: payment } = await supabase
        .from('payments')
        .select('id, status')
        .eq('application_id', requestId)
        .limit(1)
      if (payment && payment.length > 0) {
        await supabase.from('payments').update({ status: 'paid' }).eq('id', payment[0].id)
      }
      // Change status to accepted (payment confirmed → admin reviews)
      const result = await changeStatus(requestId, 'accepted' as AppStatus, 'تم تأكيد الدفع', me.id)
      if (!result.ok) {
        return jsonError(result.error, result.status || 500)
      }
      return json({ ok: true, status: result.status, progress: result.progress, label: result.label })
    }

    // All other actions map to a status via actionToStatus
    const newStatus = actionToStatus(action)
    if (!newStatus) {
      return jsonError('إجراء غير معروف', 400)
    }

    // Require a reason for reject and return_for_correction
    const finalReason = rejectReason?.trim() || reason?.trim() || ''
    if (action === 'reject' || action === 'return') {
      if (!finalReason) {
        return jsonError('السبب مطلوب لهذا الإجراء', 400)
      }
    }
    const note = (action === 'reject' || action === 'return') ? finalReason : null
    const result = await changeStatus(requestId, newStatus as AppStatus, note, me.id)
    if (!result.ok) {
      return jsonError(result.error, result.status || 500)
    }

    return json({ ok: true, status: result.status, progress: result.progress, label: result.label })
  })
}
