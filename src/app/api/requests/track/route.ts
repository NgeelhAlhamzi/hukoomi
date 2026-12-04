import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { statusLabel } from '@/lib/status'

export const runtime = 'nodejs'

// GET /api/requests/track?number=APP-2026-XXXX
// Read-only inquiry: any authenticated citizen can look up a request by tracking number.
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    const trackingNumber = req.nextUrl.searchParams.get('number')?.trim()
    if (!trackingNumber) return jsonError('اكتب رقم التتبع', 400)

    const { data, error } = await supabase
      .from('applications')
      .select('id, tracking_number, service_title, status, notes, form_data, created_at, updated_at')
      .eq('tracking_number', trackingNumber)
      .limit(1)

    if (error || !data || data.length === 0) {
      return jsonError('لم يتم العثور على طلب بهذا الرقم', 404)
    }

    const r = data[0] as {
      id: string; tracking_number: string; service_title: string | null
      status: string; notes: string | null; form_data: Record<string, unknown> | null
      created_at: string; updated_at: string | null
    }

    const fd = (r.form_data && typeof r.form_data === 'object') ? r.form_data as Record<string, unknown> : {}
    return json({
      request: {
        trackingNumber: r.tracking_number,
        serviceTitle: r.service_title || 'خدمة',
        status: r.status,
        statusLabel: statusLabel(r.status),
        serviceType: (fd.serviceType as string) || r.service_title || '',
        adminNote: (fd.adminNote as string) || r.notes || '',
        createdAt: new Date(r.created_at).toLocaleString('ar'),
        updatedAt: new Date(r.updated_at || r.created_at).toLocaleString('ar'),
      },
    })
  })
}
