import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { isAdminRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

const TRAFFIC_SERVICE_ID = '68b99017-b3d3-46d0-852f-2bc0d48d8681'

// GET — citizen searches fines by national_id or plate_number;
//       admin sees all fines in their city
// Filter by form_data.serviceType = 'traffic_fine' (NOT by service_id, since
// complaints also share the same service_id placeholder)
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    const nationalId = req.nextUrl.searchParams.get('national_id')?.trim()
    const plateNumber = req.nextUrl.searchParams.get('plate_number')?.trim()

    let query = supabase
      .from('applications')
      .select('id, tracking_number, status, notes, form_data, created_at, updated_at')
      .eq('service_id', TRAFFIC_SERVICE_ID)
      .order('created_at', { ascending: false })

    const { data, error } = await query.limit(200)
    if (error) return json({ fines: [] })

    // Filter in memory: only rows where form_data.serviceType = 'traffic_fine'
    // This excludes complaints that share the same service_id placeholder
    let fines = (data || [])
      .filter((r: Record<string, unknown>) => {
        const fd = (r.form_data as Record<string, unknown>) || {}
        return fd.serviceType === 'traffic_fine'
      })
      .map((r: Record<string, unknown>) => {
      const fd = (r.form_data as Record<string, unknown>) || {}
      return {
        id: r.id as string,
        trackingNumber: r.tracking_number as string,
        nationalId: (fd.nationalId as string) || '',
        plateNumber: (fd.plateNumber as string) || '',
        violationType: (fd.violationType as string) || '',
        violationDate: (fd.violationDate as string) || '',
        location: (fd.location as string) || '',
        city: (fd.city as string) || '',
        amountYer: (fd.amountYer as number) || 0,
        status: r.status as string, // unpaid / paid
        createdAt: r.created_at as string,
      }
    })

    // Citizen filters by national_id or plate_number
    if (!isAdminRole(me.role)) {
      if (nationalId) fines = fines.filter(f => f.nationalId === nationalId)
      if (plateNumber) fines = fines.filter(f => f.plateNumber === plateNumber)
    }

    return json({ fines, total: fines.length, totalAmount: fines.filter(f => f.status === 'unpaid').reduce((s, f) => s + f.amountYer, 0) })
  })
}

// POST — admin creates a new fine
export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    if (!isAdminRole(me.role)) return jsonError('ممنوع', 403)

    const body = await req.json()
    const { nationalId, plateNumber, violationType, violationDate, location, city, amountYer } = body as {
      nationalId?: string; plateNumber?: string; violationType?: string
      violationDate?: string; location?: string; city?: string; amountYer?: number
    }
    if (!plateNumber || !city || !amountYer) return jsonError('رقم اللوحة والمدينة والمبلغ مطلوبة', 400)

    const formData = {
      serviceType: 'traffic_fine',
      nationalId: nationalId || '',
      plateNumber, violationType: violationType || '', violationDate: violationDate || '',
      location: location || '', city, amountYer,
    }

    const { data, error } = await supabase
      .from('applications')
      .insert({
        user_id: me.id,
        service_id: TRAFFIC_SERVICE_ID,
        service_title: 'مخالفة مرور',
        applicant_name: plateNumber,
        phone: '',
        status: 'unpaid',
        notes: `مخالفة مرور: ${plateNumber}`,
        form_data: formData,
      })
      .select('id, tracking_number')
      .single()

    if (error || !data) return jsonError('فشل إنشاء المخالفة', 500)
    return json({ ok: true, id: data.id, trackingNumber: data.tracking_number })
  })
}

// PATCH — citizen pays a fine (status -> paid)
export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    const { fineId, action } = await req.json() as { fineId?: string; action?: string }
    if (!fineId || !action) return jsonError('حدد المخالفة والإجراء', 400)

    const newStatus = action === 'pay' ? 'paid' : action === 'confirm' ? 'paid' : null
    if (!newStatus) return jsonError('إجراء غير معروف', 400)

    const { error } = await supabase
      .from('applications')
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq('id', fineId)

    if (error) return jsonError('فشل تحديث الحالة', 500)
    return json({ ok: true, status: newStatus })
  })
}
