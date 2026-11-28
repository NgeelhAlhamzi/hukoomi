import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// Notes JSON shape stored in applications.notes (production Supabase)
type AppNotes = {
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

function parseNotes(raw: unknown): AppNotes {
  if (typeof raw === 'string') {
    if (!raw) return {}
    try { return JSON.parse(raw) as AppNotes } catch { return {} }
  }
  if (raw && typeof raw === 'object') return raw as AppNotes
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

function daysBetween(from: Date, toStr: string | null | undefined): number | null {
  if (!toStr) return null
  const to = new Date(toStr)
  if (isNaN(to.getTime())) return null
  return Math.ceil((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000))
}

// GET: fetch the latest request for the logged-in citizen + family doc status.
// Used by the assistant to proactively report request progress.
// Reads from `applications` (notes JSON parsed for progress/currentStep/rejectReason)
// and `family_members` in Supabase.
export async function GET(_req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('سجل دخول عشان أشيك على معاملتك', 401)

    const firstName = me.name.split(/\s+/)[0] || 'صديقي'

    // Latest non-draft application for the user
    const { data: latestReq, error } = await supabase
      .from('applications')
      .select('id, tracking_number, status, notes, service_title, created_at')
      .eq('user_id', me.id)
      .neq('status', 'draft')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (error) {
      console.error('assistant/track-request GET applications error:', error.message)
    }

    const notes = parseNotes(latestReq?.notes)
    const svc = latestReq?.service_title || 'خدمة'
    const track = latestReq?.tracking_number || ''
    const status = latestReq?.status || ''
    const pct = typeof notes.progress === 'number'
      ? notes.progress
      : progressFromStatus(status)
    const step = notes.currentStep || ''
    const rejectReason = notes.rejectReason || null

    let requestSummary = ''
    if (latestReq) {
      if (status === 'reviewing') {
        requestSummary = `طلب ${svc} رقم ${track} قيد المراجعة عند الأدمن (${pct}%)، أول ما يقبله بخبرك.`
      } else if (status === 'pending_fingerprint') {
        requestSummary = `طلب ${svc} رقم ${track} مقبول (${pct}%)، باقي عليك تروح للبصمة، تبي عنوان المكتب؟`
      } else if (status === 'pending_payment_confirm') {
        requestSummary = `طلب ${svc} رقم ${track} بانتظار تأكيد الدفع (${pct}%).`
      } else if (status === 'ready_for_pickup') {
        requestSummary = `طلب ${svc} رقم ${track} جاهز للاستلام (${pct}%)، روح للمكتب واستلمه.`
      } else if (status === 'completed') {
        requestSummary = `طلب ${svc} رقم ${track} تم بنجاح.`
      } else if (status === 'rejected') {
        requestSummary = `طلب ${svc} رقم ${track} مرفوض${rejectReason ? '، السبب: ' + rejectReason : ''}.`
      } else {
        requestSummary = `طلب ${svc} رقم ${track} وصل ${pct}%.`
      }
    } else {
      requestSummary = `ما عندك طلبات لحد الحين.`
    }

    // Family doc checks (passport + ID card)
    const { data: familyRows, error: familyErr } = await supabase
      .from('family_members')
      .select('id, name, passport_expiry, id_card_expiry')
      .eq('user_id', me.id)
      .order('created_at', { ascending: true })

    if (familyErr) {
      console.error('assistant/track-request GET family_members error:', familyErr.message)
    }

    const family = familyRows || []
    const familyIssues: { name: string; issue: string; days: number }[] = []
    const today = new Date()
    for (const f of family) {
      const passportDays = daysBetween(today, f.passport_expiry)
      if (passportDays !== null) {
        if (passportDays < 0) familyIssues.push({ name: f.name, issue: 'جواز منتهي', days: passportDays })
        else if (passportDays <= 30) familyIssues.push({ name: f.name, issue: `جواز بتنتهي بعد ${passportDays} يوم`, days: passportDays })
      }
      const idCardDays = daysBetween(today, f.id_card_expiry)
      if (idCardDays !== null) {
        if (idCardDays < 0) familyIssues.push({ name: f.name, issue: 'بطاقة منتهية', days: idCardDays })
        else if (idCardDays <= 30) familyIssues.push({ name: f.name, issue: `بطاقة بتنتهي بعد ${idCardDays} يوم`, days: idCardDays })
      }
    }

    // Build proactive summary
    let proactive = `هلا يا ${firstName}، `
    if (latestReq && status !== 'completed' && status !== 'rejected') {
      proactive += requestSummary
    } else if (familyIssues.length > 0) {
      proactive += familyIssues.map((fi) => `${fi.name}: ${fi.issue}`).join('، ') + '.'
    } else {
      proactive += `كل أوراقك تمام، اش تبي تنجز اليوم؟`
    }

    return json({
      firstName,
      requestSummary,
      proactive,
      hasActiveRequest: !!latestReq && status !== 'completed' && status !== 'rejected',
      latestRequest: latestReq ? {
        id: latestReq.id,
        trackingNumber: latestReq.tracking_number,
        serviceName: svc,
        status,
        progress: pct,
        currentStep: step,
        rejectReason,
      } : null,
      familyCount: family.length,
      familyIssues,
    })
  })
}
