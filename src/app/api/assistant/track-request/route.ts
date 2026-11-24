import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// GET: fetch the latest request for the logged-in citizen + family doc status
// Used by the assistant to proactively report request progress.
export async function GET(_req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('سجل دخول عشان أشيك على معاملتك', 401)

    const firstName = me.name.split(/\s+/)[0] || 'صديقي'

    // Latest request
    const latestReq = await db.serviceRequest.findFirst({
      where: { userId: me.id, isDraft: false },
      orderBy: { createdAt: 'desc' },
      include: { service: true },
    })

    let requestSummary = ''
    if (latestReq) {
      const pct = latestReq.progress
      const step = latestReq.currentStep
      const status = latestReq.status
      const svc = latestReq.service.name
      const track = latestReq.trackingNumber

      if (status === 'reviewing') {
        requestSummary = `طلب ${svc} رقم ${track} قيد المراجعة عند الأدمن (${pct}%)، أول ما يقبله بخبرك.`
      } else if (status === 'pending_fingerprint') {
        requestSummary = `طلب ${svc} رقم ${track} مقبول (${pct}%)، باقي عليك تروح للبصمة، تبي عنوان المكتب؟`
      } else if (status === 'pending_payment_confirm') {
        requestSummary = `طلب ${svc} رقم ${track} بانتظار تأكيد الدفع (${pct}%).`
      } else if (status === 'ready_for_pickup') {
        requestSummary = `طلب ${svc} رقم ${track} جاهز للاستلام (${pct}%)، روح للمكتب واستلمه.`
      } else if (status === 'completed') {
        requestSummary = `طلب ${svc} رقم ${track} تم بنجاح (${pct}%).`
      } else if (status === 'rejected') {
        requestSummary = `طلب ${svc} رقم ${track} مرفوض${latestReq.rejectReason ? '، السبب: ' + latestReq.rejectReason : ''}.`
      } else {
        requestSummary = `طلب ${svc} رقم ${track} وصل ${pct}%.`
      }
    } else {
      requestSummary = `ما عندك طلبات لحد الحين.`
    }

    // Family doc checks
    const family = await db.familyMember.findMany({ where: { userId: me.id } })
    const familyIssues: { name: string; issue: string; days: number }[] = []
    const today = new Date()
    for (const f of family) {
      if (f.passportExpiry) {
        const d = new Date(f.passportExpiry)
        const diff = Math.ceil((d.getTime() - today.getTime()) / (24 * 60 * 60 * 1000))
        if (diff < 0) familyIssues.push({ name: f.name, issue: 'جواز منتهي', days: diff })
        else if (diff <= 30) familyIssues.push({ name: f.name, issue: `جواز بتنتهي بعد ${diff} يوم`, days: diff })
      }
      if (f.idCardExpiry) {
        const d = new Date(f.idCardExpiry)
        const diff = Math.ceil((d.getTime() - today.getTime()) / (24 * 60 * 60 * 1000))
        if (diff < 0) familyIssues.push({ name: f.name, issue: 'بطاقة منتهية', days: diff })
        else if (diff <= 30) familyIssues.push({ name: f.name, issue: `بطاقة بتنتهي بعد ${diff} يوم`, days: diff })
      }
    }

    // Build proactive summary
    let proactive = `هلا يا ${firstName}، `
    if (latestReq && latestReq.status !== 'completed' && latestReq.status !== 'rejected') {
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
      hasActiveRequest: !!latestReq && latestReq.status !== 'completed' && latestReq.status !== 'rejected',
      latestRequest: latestReq ? {
        id: latestReq.id,
        trackingNumber: latestReq.trackingNumber,
        serviceName: latestReq.service.name,
        status: latestReq.status,
        progress: latestReq.progress,
        currentStep: latestReq.currentStep,
        rejectReason: latestReq.rejectReason,
      } : null,
      familyCount: family.length,
      familyIssues,
    })
  })
}
