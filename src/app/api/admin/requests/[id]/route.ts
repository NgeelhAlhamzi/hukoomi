import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { isAdminRole } from '@/lib/role-routing'
import { statusLabel, statusPercent } from '@/lib/status'

export const runtime = 'nodejs'

// GET full details of a single request for the admin detail view.
// Returns: application fields + form_data + documents + status history.
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    if (!isAdminRole(me.role)) return jsonError('ممنوع - ليس لديك صلاحية', 403)

    const { id } = await params
    if (!id) return jsonError('حدد الطلب', 400)

    // Load the application with all fields
    const { data: app, error: appErr } = await supabase
      .from('applications')
      .select('id, tracking_number, user_id, service_id, service_title, applicant_name, phone, status, notes, form_data, created_at, updated_at')
      .eq('id', id)
      .limit(1)
    if (appErr || !app || app.length === 0) {
      return jsonError('الطلب غير موجود', 404)
    }
    const r = app[0] as {
      id: string; tracking_number: string; user_id: string; service_id: string
      service_title: string | null; applicant_name: string | null; phone: string | null
      status: string; notes: string | null; form_data: Record<string, unknown> | null
      created_at: string; updated_at: string | null
    }

    // Load documents
    const { data: docs, error: docsErr } = await supabase
      .from('application_documents')
      .select('id, file_name, file_url, created_at')
      .eq('application_id', id)
      .order('created_at', { ascending: true })

    // Load status history
    const { data: history, error: histErr } = await supabase
      .from('application_status_history')
      .select('id, status, note, created_at')
      .eq('application_id', id)
      .order('created_at', { ascending: true })

    if (docsErr) console.error('admin request detail docs error:', docsErr.message)
    if (histErr) console.error('admin request detail history error:', histErr.message)

    // Load payment info if any
    const { data: payments } = await supabase
      .from('payments')
      .select('id, method, status, amount, created_at')
      .eq('application_id', id)
      .order('created_at', { ascending: false })

    const fd = (r.form_data && typeof r.form_data === 'object') ? r.form_data as Record<string, unknown> : {}
    let requestType = (fd.requestType as string) || ''
    if (!requestType) {
      const notesStr = r.notes || ''
      const typeMatch = notesStr.match(/نوع الطلب:\s*([^|]+)/)
      if (typeMatch) requestType = typeMatch[1].trim()
    }

    // Extract reject reason from form_data or notes
    let rejectReason = (fd.rejectReason as string) || ''
    if (!rejectReason) {
      const notesStr = r.notes || ''
      const reasonMatch = notesStr.match(/السبب:\s*(.+)/)
      if (reasonMatch) rejectReason = reasonMatch[1].trim()
    }

    return json({
      request: {
        id: r.id,
        trackingNumber: r.tracking_number,
        userId: r.user_id,
        serviceId: r.service_id,
        serviceName: r.service_title || 'خدمة',
        status: r.status,
        statusLabel: statusLabel(r.status),
        progress: statusPercent(r.status),
        applicantName: r.applicant_name || 'مواطن',
        phone: r.phone || '',
        notes: r.notes || '',
        requestType,
        rejectReason,
        formData: fd,
        createdAt: new Date(r.created_at).toISOString(),
        updatedAt: new Date(r.updated_at || r.created_at).toISOString(),
      },
      documents: (docs || []).map((d: { id: string; file_name: string; file_url: string; created_at: string }) => ({
        id: d.id,
        fileName: d.file_name,
        fileUrl: d.file_url,
        fieldKey: d.file_name.split('_')[0] || 'doc',
        createdAt: d.created_at,
      })),
      history: (history || []).map((h: { id: string; status: string; note: string | null; created_at: string }) => ({
        id: h.id,
        status: h.status,
        statusLabel: statusLabel(h.status),
        note: h.note || '',
        createdAt: new Date(h.created_at).toISOString(),
      })),
      payments: (payments || []).map((p: { id: string; method: string | null; status: string | null; amount: number | null; created_at: string }) => ({
        id: p.id,
        method: p.method || '',
        status: p.status || '',
        amount: p.amount || 0,
        createdAt: new Date(p.created_at).toISOString(),
      })),
    })
  })
}
