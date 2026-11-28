import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { SERVICE_STEPS } from '@/lib/types'
import { SERVICES_SEED } from '@/lib/constants'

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

// Compute the steps array for a request based on SERVICE_STEPS + current status/progress.
// Steps are NOT stored in the DB — they're derived from the service code and progress.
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

// GET citizen requests (optionally filter by status / drafts)
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const status = req.nextUrl.searchParams.get('status')
    const drafts = req.nextUrl.searchParams.get('drafts')

    let query = supabase
      .from('applications')
      .select('id, tracking_number, user_id, service_id, service_title, applicant_name, phone, status, notes, created_at, updated_at')
      .eq('user_id', me.id)
      .order('created_at', { ascending: false })

    if (status && status !== 'all') {
      query = query.eq('status', status)
    }
    if (drafts === 'exclude') {
      query = query.neq('status', 'draft')
    }

    const { data, error } = await query
    if (error) {
      console.error('citizen/requests GET error:', error.message)
      return jsonError('فشل تحميل الطلبات', 500)
    }

    let rows: NonNullable<typeof data> = data || []
    // JSON-based filters have to happen in memory because PostgREST can't filter on JSON.
    if (drafts === 'only') {
      rows = rows.filter((r) => {
        const n = parseNotes(r.notes)
        return n.isDraft === true || r.status === 'draft'
      })
    } else if (drafts === 'exclude') {
      rows = rows.filter((r) => {
        const n = parseNotes(r.notes)
        return n.isDraft !== true && r.status !== 'draft'
      })
    }

    return json({
      requests: rows.map((r) => {
        const notes = parseNotes(r.notes)
        const serviceTitle = r.service_title || 'خدمة'
        const serviceCode = notes.serviceCode || ''
        const progress = typeof notes.progress === 'number'
          ? notes.progress
          : progressFromStatus(r.status)
        const currentStep = notes.currentStep || ''
        const steps = computeSteps(serviceCode, r.status, progress)
        return {
          id: r.id,
          trackingNumber: r.tracking_number,
          serviceCode,
          serviceName: serviceTitle,
          city: notes.city || me.city || 'المكلا',
          status: r.status,
          progress,
          rejectReason: notes.rejectReason || null,
          currentStep,
          paymentMethod: notes.paymentMethod || null,
          paymentConfirmed: notes.paymentConfirmed || false,
          isDraft: notes.isDraft === true || r.status === 'draft',
          requestType: notes.requestType || null,
          formData: notes.formData || {},
          createdAt: new Date(r.created_at).toISOString(),
          updatedAt: new Date(r.updated_at || r.created_at).toISOString(),
          steps,
        }
      }),
    })
  })
}

// POST create new request (citizen) - handles FormData with file uploads
export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    if (me.role !== 'citizen') return jsonError('هذه الخدمة للمواطنين فقط', 403)

    let serviceCode: string | null = null
    let city: string | null = null
    let requestType: string | null = null
    let draft = false
    let formDataJson = '{}'
    const files: { key: string; file: File }[] = []

    const contentType = req.headers.get('content-type') || ''
    if (contentType.includes('multipart/form-data')) {
      const form = await req.formData()
      serviceCode = (form.get('serviceCode') as string) || null
      city = (form.get('city') as string) || null
      requestType = (form.get('requestType') as string) || null
      draft = form.get('draft') === 'true'
      formDataJson = (form.get('formData') as string) || '{}'
      for (const [key, value] of form.entries()) {
        if (key.startsWith('file_') && value instanceof File) {
          files.push({ key: key.replace('file_', ''), file: value })
        }
      }
    } else {
      // legacy JSON path
      const body = await req.json()
      serviceCode = body.serviceCode || null
      city = body.city || null
      requestType = body.requestType || null
      draft = body.draft || false
      formDataJson = JSON.stringify(body.formData || {})
    }

    if (!serviceCode) return jsonError('حدد الخدمة')
    const seed = SERVICES_SEED.find((s) => s.code === serviceCode)
    if (!seed) return jsonError('الخدمة غير موجودة', 404)

    // Look up the Supabase service by title (exact match first, then keyword fallback)
    let serviceId: string | null = null
    const { data: exactRow } = await supabase
      .from('services')
      .select('id, title')
      .ilike('title', seed.name)
      .limit(1)
      .maybeSingle()
    if (exactRow) {
      serviceId = exactRow.id
    } else {
      const keyword =
        serviceCode === 'PASSPORT' ? 'جواز' :
        serviceCode === 'ID-CARD' ? 'بطاقة' :
        serviceCode === 'LICENSE' ? 'رخصة' :
        serviceCode === 'BUSINESS' ? 'تجاري' :
        serviceCode === 'TRAFFIC' ? 'مخالفات' :
        serviceCode === 'TAX' ? 'ضرائب' : ''
      if (keyword) {
        const { data: kwRow } = await supabase
          .from('services')
          .select('id, title')
          .ilike('title', `%${keyword}%`)
          .limit(1)
          .maybeSingle()
        if (kwRow) serviceId = kwRow.id
      }
    }
    if (!serviceId) return jsonError('الخدمة غير موجودة', 404)

    const validCities = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين']
    const reqCity = city && validCities.includes(city) ? city : (me.city || 'المكلا')

    // Generate HUK-2026-XXX tracking number (sequential per year)
    const year = new Date().getFullYear()
    const prefix = `HUK-${year}-`
    const { count } = await supabase
      .from('applications')
      .select('id', { count: 'exact', head: true })
      .like('tracking_number', `${prefix}%`)
    const seq = String((count || 0) + 1).padStart(3, '0')
    const tracking = `${prefix}${seq}`

    const stepsDef = SERVICE_STEPS[serviceCode]
    const status = draft ? 'draft' : 'reviewing'
    const firstStep = draft ? 'مسودة' : (stepsDef?.online[0] ?? 'قيد المراجعة')
    const progress = draft ? 5 : 20

    // Save attachments to /public/uploads (best-effort) and collect URLs into formData
    const uploadedFiles: Record<string, string> = {}
    for (const { key, file } of files) {
      try {
        const arrayBuffer = await file.arrayBuffer()
        const buffer = Buffer.from(arrayBuffer)
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
        const fileName = `${key}_${Date.now()}_${safeName}`
        const { writeFile, mkdir } = await import('fs/promises')
        const path = await import('path')
        const uploadsDir = path.join(process.cwd(), 'public', 'uploads')
        await mkdir(uploadsDir, { recursive: true })
        await writeFile(path.join(uploadsDir, fileName), buffer)
        uploadedFiles[key] = `/uploads/${fileName}`
      } catch {
        // ignore file errors - request still created
      }
    }

    // Build formData object — merge text fields + uploaded file URLs
    let formDataObj: Record<string, unknown> = {}
    try {
      formDataObj = JSON.parse(formDataJson) as Record<string, unknown>
    } catch {
      formDataObj = {}
    }
    for (const [k, v] of Object.entries(uploadedFiles)) {
      formDataObj[`${k}_url`] = v
    }

    const notes: NotesShape = {
      city: reqCity,
      progress,
      currentStep: firstStep,
      formData: formDataObj,
      paymentMethod: null,
      receiptUrl: null,
      paymentConfirmed: false,
      rejectReason: null,
      isDraft: draft,
      requestType,
      serviceCode,
    }

    const { data: newReq, error: insertError } = await supabase
      .from('applications')
      .insert({
        tracking_number: tracking,
        user_id: me.id,
        service_id: serviceId,
        service_title: seed.name,
        applicant_name: me.name,
        phone: me.phone,
        status,
        notes: JSON.stringify(notes),
      })
      .select('id, tracking_number, created_at, updated_at')
      .single()

    if (insertError || !newReq) {
      console.error('citizen/requests POST insert error:', insertError?.message)
      return jsonError('فشل حفظ الطلب', 500)
    }

    // Notify citizen (only for non-draft)
    if (!draft) {
      await supabase.from('notifications').insert({
        user_id: me.id,
        title: 'تم استلام طلبك',
        message: `طلب ${seed.name} برقم ${tracking} قيد المراجعة.`,
        is_read: false,
      })
    }
    // Audit log
    await supabase.from('audit_logs').insert({
      user_id: me.id,
      action: 'request_create',
      details: `${draft ? 'مسودة' : 'طلب جديد'} ${serviceCode} - ${tracking}`,
    })
    return json({ ok: true, trackingNumber: tracking, id: newReq.id })
  })
}

// PATCH update request (payment / cancel / message)
export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { requestId, action, paymentMethod, receiptUrl, message } = body as {
      requestId?: string
      action?: string
      paymentMethod?: string
      receiptUrl?: string
      message?: string
    }
    if (!requestId || !action) return jsonError('حدد الطلب والإجراء')

    // Load request
    const { data: r, error } = await supabase
      .from('applications')
      .select('id, tracking_number, user_id, status, notes, created_at, updated_at')
      .eq('id', requestId)
      .limit(1)
      .maybeSingle()
    if (error) {
      console.error('citizen/requests PATCH load error:', error.message)
      return jsonError('فشل تحميل الطلب', 500)
    }
    if (!r) return jsonError('الطلب غير موجود', 404)
    if (r.user_id !== me.id && me.role === 'citizen') return jsonError('ممنوع', 403)

    const notes = parseNotes(r.notes)

    if (action === 'cancel') {
      if (r.status === 'completed') return jsonError('لا يمكن إلغاء طلب مكتمل')
      const newNotes: NotesShape = {
        ...notes,
        rejectReason: 'ألغاه المواطن',
        progress: 0,
        isDraft: false,
        currentStep: 'ملغى',
      }
      const { data: updated, error: updErr } = await supabase
        .from('applications')
        .update({
          status: 'rejected',
          notes: JSON.stringify(newNotes),
          updated_at: new Date().toISOString(),
        })
        .eq('id', requestId)
        .select('id, tracking_number, status, notes, created_at, updated_at')
        .maybeSingle()
      if (updErr) {
        console.error('citizen/requests PATCH cancel error:', updErr.message)
        return jsonError('فشل التحديث', 500)
      }
      await supabase.from('notifications').insert({
        user_id: me.id,
        title: 'تم إلغاء الطلب',
        message: `طلب ${r.tracking_number} ألغي.`,
        is_read: false,
      })
      await supabase.from('audit_logs').insert({
        user_id: me.id,
        action: 'request_cancel',
        details: `إلغاء الطلب ${r.tracking_number}`,
      })
      return json({ ok: true, request: updated })
    }

    if (action === 'upload_payment') {
      if (!paymentMethod || !receiptUrl) return jsonError('حدد طريقة الدفع وارفع صورة السند')
      const newNotes: NotesShape = {
        ...notes,
        paymentMethod,
        receiptUrl,
        paymentConfirmed: false,
        progress: 40,
        currentStep: 'بانتظار تأكيد الدفع',
      }
      const { data: updated, error: updErr } = await supabase
        .from('applications')
        .update({
          status: 'pending_payment_confirm',
          notes: JSON.stringify(newNotes),
          updated_at: new Date().toISOString(),
        })
        .eq('id', requestId)
        .select('id, tracking_number, status, notes, created_at, updated_at')
        .maybeSingle()
      if (updErr) {
        console.error('citizen/requests PATCH upload_payment error:', updErr.message)
        return jsonError('فشل رفع السند', 500)
      }
      await supabase.from('notifications').insert({
        user_id: me.id,
        title: 'تم رفع سند الدفع',
        message: `سند الدفع للطلب ${r.tracking_number} بانتظار تأكيد الأدمن.`,
        is_read: false,
      })
      return json({ ok: true, request: updated })
    }

    if (action === 'message') {
      if (!message) return jsonError('اكتب الرسالة')
      const messages = notes.messages || []
      messages.push({
        id: Date.now().toString(),
        message,
        fromAdmin: false,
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
        console.error('citizen/requests PATCH message error:', updErr.message)
        return jsonError('فشل إرسال الرسالة', 500)
      }
      return json({ ok: true })
    }

    return jsonError('إجراء غير معروف')
  })
}
