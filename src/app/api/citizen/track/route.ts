import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { statusLabel, statusPercent } from '@/lib/status'

export const runtime = 'nodejs'

// GET /api/citizen/track?number=APP-2026-XXXX
// Track a request by tracking number. Returns the current status + full history.
// The citizen must be authenticated — they can only track their own requests.
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    const trackingNumber = req.nextUrl.searchParams.get('number')?.trim()
    if (!trackingNumber) return jsonError('اكتب رقم التتبع', 400)

    // Find the application by tracking_number, owned by this user
    const { data: app, error: appErr } = await supabase
      .from('applications')
      .select('id, tracking_number, user_id, service_id, service_title, applicant_name, phone, status, notes, form_data, created_at, updated_at')
      .eq('tracking_number', trackingNumber)
      .eq('user_id', me.id)
      .limit(1)

    if (appErr || !app || app.length === 0) {
      return jsonError('لم يتم العثور على طلب بهذا الرقم', 404)
    }

    const r = app[0] as {
      id: string; tracking_number: string; user_id: string; service_id: string
      service_title: string | null; applicant_name: string | null; phone: string | null
      status: string; notes: string | null; form_data: Record<string, unknown> | null
      created_at: string; updated_at: string | null
    }

    // Load status history
    const { data: history, error: histErr } = await supabase
      .from('application_status_history')
      .select('id, status, note, created_at')
      .eq('application_id', r.id)
      .order('created_at', { ascending: true })

    if (histErr) console.error('track history error:', histErr.message)

    const fd = (r.form_data && typeof r.form_data === 'object') ? r.form_data as Record<string, unknown> : {}
    let requestType = (fd.requestType as string) || ''
    if (!requestType) {
      const notesStr = r.notes || ''
      const typeMatch = notesStr.match(/نوع الطلب:\s*([^|]+)/)
      if (typeMatch) requestType = typeMatch[1].trim()
    }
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
        serviceName: r.service_title || 'خدمة',
        status: r.status,
        statusLabel: statusLabel(r.status),
        progress: statusPercent(r.status),
        applicantName: r.applicant_name || 'مواطن',
        requestType,
        rejectReason,
        city: (fd.city as string) || (fd.governorate as string) || (fd.addressGov as string) || 'المكلا',
        createdAt: new Date(r.created_at).toISOString(),
        updatedAt: new Date(r.updated_at || r.created_at).toISOString(),
      },
      history: (history || []).map((h: { id: string; status: string; note: string | null; created_at: string }) => ({
        id: h.id,
        status: h.status,
        statusLabel: statusLabel(h.status),
        note: h.note || '',
        createdAt: new Date(h.created_at).toISOString(),
      })),
    })
  })
}
