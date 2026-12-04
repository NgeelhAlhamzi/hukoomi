import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { isAdminRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

// Complaints use the applications table with service_title = 'شكوى أو اقتراح'
// We use the traffic service ID as a placeholder (service_id is required FK),
// but service_title is overridden to 'شكوى أو اقتراح'.
const COMPLAINT_SERVICE_ID = '68b99017-b3d3-46d0-852f-2bc0d48d8681'

// GET — citizen sees their own complaints; admin sees all
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    let query = supabase
      .from('applications')
      .select('id, tracking_number, user_id, status, notes, form_data, created_at, updated_at')
      .eq('service_title', 'شكوى أو اقتراح')
      .order('created_at', { ascending: false })

    if (!isAdminRole(me.role)) {
      query = query.eq('user_id', me.id)
    }

    const { data, error } = await query.limit(100)
    if (error) return json({ complaints: [] })

    const complaints = (data || []).map((r: Record<string, unknown>) => {
      const fd = (r.form_data as Record<string, unknown>) || {}
      return {
        id: r.id as string,
        trackingNumber: r.tracking_number as string,
        complaintType: (fd.complaintType as string) || '',
        department: (fd.department as string) || '',
        title: (fd.title as string) || '',
        description: (fd.description as string) || '',
        attachmentUrl: (fd.attachmentUrl as string) || '',
        status: r.status as string, // new / in_progress / resolved
        city: (fd.city as string) || '',
        adminNote: (r.notes as string) || '',
        createdAt: r.created_at as string,
      }
    })

    return json({ complaints })
  })
}

// POST — citizen submits a complaint or suggestion
export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    const body = await req.json()
    const { complaintType, department, title, description, city, attachmentUrl } = body as {
      complaintType?: string; department?: string; title?: string
      description?: string; city?: string; attachmentUrl?: string
    }
    if (!complaintType || !department || !title || !description || !city) {
      return jsonError('النوع والقسم والعنوان والوصف والمدينة مطلوبة', 400)
    }

    const formData = {
      serviceType: 'complaint',
      complaintType, // شكوى / اقتراح
      department,    // الأحوال / المرور / السجل / الضرائب / الجوازات
      title, description,
      attachmentUrl: attachmentUrl || '',
      city,
    }

    const { data, error } = await supabase
      .from('applications')
      .insert({
        user_id: me.id,
        service_id: COMPLAINT_SERVICE_ID,
        service_title: 'شكوى أو اقتراح',
        applicant_name: me.name,
        phone: me.phone,
        status: 'new',
        notes: `${complaintType} - ${department}`,
        form_data: formData,
      })
      .select('id, tracking_number')
      .single()

    if (error || !data) return jsonError('فشل حفظ الشكوى', 500)
    return json({ ok: true, id: data.id, trackingNumber: data.tracking_number })
  })
}

// PATCH — admin updates complaint status and adds admin_note
export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    if (!isAdminRole(me.role)) return jsonError('ممنوع', 403)

    const { complaintId, status, adminNote } = await req.json() as {
      complaintId?: string; status?: string; adminNote?: string
    }
    if (!complaintId || !status) return jsonError('حدد الشكوى والحالة', 400)

    const validStatuses = ['new', 'in_progress', 'resolved']
    if (!validStatuses.includes(status)) return jsonError('حالة غير صحيحة', 400)

    const { data: app } = await supabase
      .from('applications')
      .select('id, form_data')
      .eq('id', complaintId)
      .limit(1)
    if (!app || app.length === 0) return jsonError('الشكوى غير موجودة', 404)
    const row = app[0] as { id: string; form_data: Record<string, unknown> | null }
    const fd = { ...(row.form_data || {}) }
    fd.adminNote = adminNote || ''

    const { error } = await supabase
      .from('applications')
      .update({
        status,
        notes: adminNote || '',
        form_data: fd,
        updated_at: new Date().toISOString(),
      })
      .eq('id', complaintId)

    if (error) return jsonError('فشل التحديث', 500)
    return json({ ok: true, status })
  })
}
