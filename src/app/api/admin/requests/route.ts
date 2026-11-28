import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { isAdminRole, canonicalRole } from '@/lib/role-routing'
import { SERVICES_SEED } from '@/lib/constants'
import { SERVICE_STEPS } from '@/lib/types'

export const runtime = 'nodejs'

// ---- Notes JSON shape (stored in applications.notes) ----
type NotesShape = {
  city?: string
  progress?: number
  currentStep?: string
  formData?: Record<string, unknown>
  paymentMethod?: string | null
  receiptUrl?: string | null
  paymentConfirmed?: boolean
  rejectReason?: string | null
  isDraft?: boolean
  requestType?: string | null
  serviceCode?: string
  messages?: { id: string; message: string; fromAdmin: boolean; createdAt: string }[]
}

function parseNotes(raw: unknown): NotesShape {
  if (typeof raw === 'string') {
    if (!raw) return {}
    try { return JSON.parse(raw) as NotesShape } catch { return {} }
  }
  if (raw && typeof raw === 'object') return raw as NotesShape
  return {}
}

function progressFromStatus(status: string): number {
  switch (status) {
    case 'draft': return 5
    case 'pending': return 10
    case 'reviewing': return 25
    case 'pending_payment_confirm': return 40
    case 'pending_fingerprint': return 60
    case 'ready_for_pickup': return 85
    case 'completed': return 100
    case 'rejected': return 0
    default: return 0
  }
}

// Map canonical admin role -> service codes that admin can see
function codesForRole(role: string): string[] | null {
  const r = canonicalRole(role)
  if (r === 'admin_general') return null // null means "all"
  if (r === 'admin_passport') return ['PASSPORT']
  if (r === 'admin_idcard') return ['ID-CARD']
  if (r === 'admin_traffic') return ['LICENSE', 'TRAFFIC']
  if (r === 'admin_business') return ['BUSINESS', 'TAX']
  return []
}

// Look up the Supabase service IDs that correspond to the given service codes
// by matching each SERVICES_SEED entry's name against services.title.
async function findServiceIdsByCodes(codes: string[]): Promise<string[]> {
  if (codes.length === 0) return []
  const seeds = SERVICES_SEED.filter((s) => codes.includes(s.code))
  const ids: string[] = []
  for (const seed of seeds) {
    const { data } = await supabase
      .from('services')
      .select('id, title')
      .ilike('title', seed.name)
      .limit(1)
      .maybeSingle()
    if (data) ids.push(data.id)
    else {
      // keyword fallback
      const keyword =
        seed.code === 'PASSPORT' ? 'جواز' :
        seed.code === 'ID-CARD' ? 'بطاقة' :
        seed.code === 'LICENSE' ? 'رخصة' :
        seed.code === 'BUSINESS' ? 'تجاري' :
        seed.code === 'TRAFFIC' ? 'مخالفات' :
        seed.code === 'TAX' ? 'ضرائب' : ''
      if (keyword) {
        const { data: kwRow } = await supabase
          .from('services')
          .select('id, title')
          .ilike('title', `%${keyword}%`)
          .limit(1)
          .maybeSingle()
        if (kwRow) ids.push(kwRow.id)
      }
    }
  }
  return ids
}

function computeSteps(serviceCode: string, status: string, progress: number) {
  const def = SERVICE_STEPS[serviceCode]
  if (!def) return []
  const all: { title: string; phase: 'online' | 'in_person' }[] = []
  for (const t of def.online) all.push({ title: t, phase: 'online' })
  for (const t of def.inPerson) all.push({ title: t, phase: 'in_person' })
  if (all.length === 0) return []

  const totalSteps = all.length
  let doneCount = Math.round((progress / 100) * totalSteps)
  if (status === 'completed') doneCount = totalSteps
  if (status === 'rejected') doneCount = 0

  return all.map((s, i) => {
    let stepStatus: 'done' | 'in_progress' | 'pending' = 'pending'
    if (i < doneCount) stepStatus = 'done'
    else if (i === doneCount && status !== 'completed' && status !== 'rejected') stepStatus = 'in_progress'
    if (status === 'completed') stepStatus = 'done'
    return {
      id: `${serviceCode}-${i + 1}`,
      stepNumber: i + 1,
      title: s.title,
      phase: s.phase,
      status: stepStatus,
    }
  })
}

type AppRow = {
  id: string
  tracking_number: string
  user_id: string
  service_id: string
  service_title: string | null
  applicant_name: string | null
  phone: string | null
  status: string
  notes: unknown
  created_at: string
  updated_at: string | null
}

function mapRow(r: AppRow) {
  const notes = parseNotes(r.notes)
  const serviceTitle = r.service_title || 'خدمة'
  const serviceCode = notes.serviceCode || ''
  const progress = typeof notes.progress === 'number'
    ? notes.progress
    : progressFromStatus(r.status)
  const steps = computeSteps(serviceCode, r.status, progress)
  return {
    id: r.id,
    trackingNumber: r.tracking_number,
    serviceCode,
    serviceName: serviceTitle,
    city: notes.city || 'المكلا',
    status: r.status,
    progress,
    rejectReason: notes.rejectReason || null,
    currentStep: notes.currentStep || '',
    paymentMethod: notes.paymentMethod || null,
    paymentReceiptUrl: notes.receiptUrl || null,
    paymentConfirmed: notes.paymentConfirmed || false,
    citizenName: r.applicant_name || 'مواطن',
    citizenPhone: r.phone || '',
    citizenIdNumber: null,
    createdAt: new Date(r.created_at).toISOString(),
    updatedAt: new Date(r.updated_at || r.created_at).toISOString(),
    steps,
    messages: (notes.messages || []).map((m) => ({
      id: m.id,
      message: m.message,
      fromAdminId: m.fromAdmin ? 'admin' : null,
      fromUserId: m.fromAdmin ? null : r.user_id,
      createdAt: m.createdAt,
    })),
  }
}

// GET all requests filtered by admin's service + optional city/status
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || !isAdminRole(me.role)) return jsonError('غير مصرح', 401)

    const serviceCode = req.nextUrl.searchParams.get('serviceCode')
    const city = req.nextUrl.searchParams.get('city')
    const status = req.nextUrl.searchParams.get('status')
    const search = req.nextUrl.searchParams.get('search')

    // Determine the set of service IDs this admin can see.
    // General admins (admin_general/super_admin) see all.
    // Otherwise, look up service IDs for the codes their role allows.
    const roleCodes = codesForRole(me.role) // null = all, [] = none
    let allowedServiceIds: string[] | null = null
    if (roleCodes !== null) {
      allowedServiceIds = await findServiceIdsByCodes(roleCodes)
    }

    // If the caller passed serviceCode (frontend filter), narrow further.
    if (serviceCode && serviceCode !== 'all') {
      const ids = await findServiceIdsByCodes([serviceCode])
      if (ids.length === 0) return json({ requests: [] })
      allowedServiceIds = allowedServiceIds
        ? allowedServiceIds.filter((id) => ids.includes(id))
        : ids
      if (allowedServiceIds.length === 0) return json({ requests: [] })
    }

    let query = supabase
      .from('applications')
      .select('id, tracking_number, user_id, service_id, service_title, applicant_name, phone, status, notes, created_at, updated_at')
      .order('created_at', { ascending: false })

    if (allowedServiceIds && allowedServiceIds.length > 0) {
      query = query.in('service_id', allowedServiceIds)
    } else if (allowedServiceIds && allowedServiceIds.length === 0) {
      // No services match this role at all
      return json({ requests: [] })
    }

    if (status && status !== 'all') {
      query = query.eq('status', status)
    }

    if (search && search.trim()) {
      const s = search.trim()
      query = query.or(
        `tracking_number.ilike.%${s}%,applicant_name.ilike.%${s}%,phone.ilike.%${s}%`
      )
    }

    const { data, error } = await query
    if (error) {
      console.error('admin/requests GET error:', error.message)
      return jsonError('فشل تحميل الطلبات', 500)
    }

    let rows = (data || []) as AppRow[]
    // city filter (stored in notes JSON — must filter in memory)
    if (city && city !== 'all') {
      rows = rows.filter((r) => {
        const n = parseNotes(r.notes)
        return (n.city || 'المكلا') === city
      })
    }

    return json({ requests: rows.map(mapRow) })
  })
}

// PATCH admin actions on request
export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || !isAdminRole(me.role)) return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { requestId, action, rejectReason, message } = body as {
      requestId?: string
      action?: string
      rejectReason?: string
      message?: string
    }
    if (!requestId || !action) return jsonError('حدد الطلب والإجراء')

    const { data: r, error } = await supabase
      .from('applications')
      .select('id, tracking_number, user_id, service_id, service_title, status, notes')
      .eq('id', requestId)
      .limit(1)
      .maybeSingle()
    if (error) {
      console.error('admin/requests PATCH load error:', error.message)
      return jsonError('فشل تحميل الطلب', 500)
    }
    if (!r) return jsonError('الطلب غير موجود', 404)

    const notes = parseNotes(r.notes)
    const serviceCode = notes.serviceCode || ''

    // Permission check: non-general admin can only act on their service codes
    if (canonicalRole(me.role) !== 'admin_general') {
      const myCodes = codesForRole(me.role) || []
      if (!serviceCode || !myCodes.includes(serviceCode)) {
        return jsonError('ممنوع - ليس لديك صلاحية على هذا الطلب', 403)
      }
    }

    let newStatus = r.status
    let newProgress = typeof notes.progress === 'number' ? notes.progress : progressFromStatus(r.status)
    let newCurrentStep = notes.currentStep || ''
    let newRejectReason: string | null = notes.rejectReason || null

    if (action === 'accept') {
      newStatus = 'reviewing'
      newProgress = 25
      newCurrentStep = 'تم القبول - جهز الأوراق'
      await supabase.from('notifications').insert({
        user_id: r.user_id,
        title: 'تم قبول طلبك',
        message: `طلب ${r.tracking_number} تم قبوله. أكمل الخطوات.`,
        is_read: false,
      })
    } else if (action === 'reject') {
      newStatus = 'rejected'
      newProgress = 0
      newCurrentStep = 'مرفوض'
      newRejectReason = rejectReason || 'ناقص أوراق'
      await supabase.from('notifications').insert({
        user_id: r.user_id,
        title: 'تم رفض طلبك',
        message: `طلب ${r.tracking_number} رفض. السبب: ${newRejectReason}`,
        is_read: false,
      })
    } else if (action === 'fingerprint_done') {
      newStatus = 'ready_for_pickup'
      newProgress = 85
      newCurrentStep = 'جاهز للاستلام'
      await supabase.from('notifications').insert({
        user_id: r.user_id,
        title: 'تمت البصمة',
        message: `طلب ${r.tracking_number} جاهز للاستلام.`,
        is_read: false,
      })
    } else if (action === 'ready') {
      newStatus = 'ready_for_pickup'
      newProgress = 85
      newCurrentStep = 'جاهز للاستلام'
      await supabase.from('notifications').insert({
        user_id: r.user_id,
        title: 'طلبك جاهز للاستلام',
        message: `طلب ${r.tracking_number} جاهز. راجع المكتب.`,
        is_read: false,
      })
    } else if (action === 'printed' || action === 'complete') {
      newStatus = 'completed'
      newProgress = 100
      newCurrentStep = 'تم'
      await supabase.from('notifications').insert({
        user_id: r.user_id,
        title: action === 'printed' ? 'تم إصدار طلبك' : 'تم إكمال الطلب',
        message: `طلب ${r.tracking_number} اكتمل بنجاح.`,
        is_read: false,
      })
    } else if (action === 'confirm_payment') {
      newStatus = 'reviewing'
      newProgress = 40
      newCurrentStep = 'تم تأكيد الدفع'
      const cpNotes: NotesShape = {
        ...notes,
        paymentConfirmed: true,
        progress: 40,
        currentStep: 'تم تأكيد الدفع',
      }
      const { data: updated, error: updErr } = await supabase
        .from('applications')
        .update({
          status: 'reviewing',
          notes: JSON.stringify(cpNotes),
          updated_at: new Date().toISOString(),
        })
        .eq('id', requestId)
        .select('id, tracking_number, status, notes, created_at, updated_at')
        .maybeSingle()
      if (updErr) {
        console.error('admin/requests PATCH confirm_payment error:', updErr.message)
        return jsonError('فشل التحديث', 500)
      }
      await supabase.from('notifications').insert({
        user_id: r.user_id,
        title: 'تم تأكيد الدفع',
        message: `تم تأكيد دفع طلب ${r.tracking_number}.`,
        is_read: false,
      })
      await supabase.from('audit_logs').insert({
        user_id: me.id,
        action: 'payment_confirm',
        details: `تأكيد دفع ${r.tracking_number}`,
      })
      return json({ ok: true, request: updated })
    } else if (action === 'message') {
      if (!message) return jsonError('اكتب الرسالة')
      const messages = notes.messages || []
      messages.push({
        id: Date.now().toString(),
        message,
        fromAdmin: true,
        createdAt: new Date().toISOString(),
      })
      const newNotes: NotesShape = { ...notes, messages }
      const { error: updErr } = await supabase
        .from('applications')
        .update({
          notes: JSON.stringify(newNotes),
          updated_at: new Date().toISOString(),
        })
        .eq('id', requestId)
      if (updErr) {
        console.error('admin/requests PATCH message error:', updErr.message)
        return jsonError('فشل إرسال الرسالة', 500)
      }
      await supabase.from('notifications').insert({
        user_id: r.user_id,
        title: 'رسالة من الأدمن',
        message: message.slice(0, 200),
        is_read: false,
      })
      return json({ ok: true })
    } else {
      return jsonError('إجراء غير معروف')
    }

    // Common path: status + notes update
    const newNotes: NotesShape = {
      ...notes,
      progress: newProgress,
      currentStep: newCurrentStep,
      rejectReason: newRejectReason,
    }
    const { data: updated, error: updErr } = await supabase
      .from('applications')
      .update({
        status: newStatus,
        notes: JSON.stringify(newNotes),
        updated_at: new Date().toISOString(),
      })
      .eq('id', requestId)
      .select('id, tracking_number, status, notes, created_at, updated_at')
      .maybeSingle()
    if (updErr) {
      console.error('admin/requests PATCH update error:', updErr.message)
      return jsonError('فشل التحديث', 500)
    }
    await supabase.from('audit_logs').insert({
      user_id: me.id,
      action: `request_${action}`,
      details: `طلب ${r.tracking_number}`,
    })
    return json({ ok: true, request: updated })
  })
}
