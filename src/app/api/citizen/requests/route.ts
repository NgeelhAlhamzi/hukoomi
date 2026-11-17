import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { SERVICE_STEPS, TRACKING_PREFIX } from '@/lib/types'

export const runtime = 'nodejs'

// GET citizen requests (optionally filter by status)
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const status = req.nextUrl.searchParams.get('status')
    const where: { userId: string; status?: string } = { userId: me.id }
    if (status && status !== 'all') where.status = status
    const requests = await db.serviceRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { service: true, steps: { orderBy: { stepNumber: 'asc' } } },
    })
    return json({
      requests: requests.map((r) => ({
        id: r.id,
        trackingNumber: r.trackingNumber,
        serviceCode: r.serviceCode,
        serviceName: r.service.name,
        city: r.city,
        status: r.status,
        progress: r.progress,
        rejectReason: r.rejectReason,
        currentStep: r.currentStep,
        paymentMethod: r.paymentMethod,
        paymentConfirmed: r.paymentConfirmed,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
        steps: r.steps.map((s) => ({
          id: s.id, stepNumber: s.stepNumber, title: s.title, phase: s.phase, status: s.status,
        })),
      })),
    })
  })
}

// POST create new request (citizen)
export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    if (me.role !== 'citizen') return jsonError('هذه الخدمة للمواطنين فقط', 403)
    const body = await req.json()
    const { serviceCode, city, draft } = body as { serviceCode?: string; city?: string; draft?: boolean }
    if (!serviceCode) return jsonError('حدد الخدمة')
    const service = await db.service.findUnique({ where: { code: serviceCode } })
    if (!service) return jsonError('الخدمة غير موجودة', 404)
    const validCities = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز']
    const reqCity = city && validCities.includes(city) ? city : me.city

    const tracking = `${TRACKING_PREFIX[serviceCode]}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`
    const stepsDef = SERVICE_STEPS[serviceCode]
    const status = draft ? 'reviewing' : 'reviewing'
    const firstStep = stepsDef.online[0] ?? 'قيد المراجعة'

    const newReq = await db.serviceRequest.create({
      data: {
        trackingNumber: tracking,
        userId: me.id,
        serviceId: service.id,
        serviceCode: service.code,
        city: reqCity,
        status,
        progress: 15,
        currentStep: firstStep,
      },
    })

    // Create steps
    let stepNum = 1
    const firstOnline = stepsDef.online[0]
    for (let i = 0; i < stepsDef.online.length; i++) {
      await db.requestStep.create({
        data: {
          requestId: newReq.id,
          stepNumber: stepNum++,
          title: stepsDef.online[i],
          phase: 'online',
          status: i === 0 ? 'in_progress' : 'pending',
        },
      })
    }
    for (const t of stepsDef.inPerson) {
      await db.requestStep.create({
        data: { requestId: newReq.id, stepNumber: stepNum++, title: t, phase: 'in_person', status: 'pending' },
      })
    }
    void firstOnline

    // Notify citizen
    await db.notification.create({
      data: {
        userId: me.id,
        title: 'تم استلام طلبك',
        body: `طلب ${service.name} برقم ${tracking} قيد المراجعة.`,
        type: 'info',
      },
    })
    await db.activityLog.create({
      data: { userId: me.id, action: 'request_create', details: `طلب جديد ${service.code} - ${tracking}` },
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
      requestId?: string; action?: string; paymentMethod?: string; receiptUrl?: string; message?: string
    }
    if (!requestId || !action) return jsonError('حدد الطلب والإجراء')
    const r = await db.serviceRequest.findUnique({ where: { id: requestId } })
    if (!r) return jsonError('الطلب غير موجود', 404)
    if (r.userId !== me.id && me.role === 'citizen') return jsonError('ممنوع', 403)

    if (action === 'cancel') {
      if (r.status === 'completed') return jsonError('لا يمكن إلغاء طلب مكتمل')
      const updated = await db.serviceRequest.update({
        where: { id: requestId },
        data: { status: 'rejected', rejectReason: 'ألغاه المواطن', progress: 0 },
      })
      await db.notification.create({
        data: { userId: me.id, title: 'تم إلغاء الطلب', body: `طلب ${r.trackingNumber} ألغي.`, type: 'info' },
      })
      return json({ ok: true, request: updated })
    }
    if (action === 'upload_payment') {
      if (!paymentMethod || !receiptUrl) return jsonError('حدد طريقة الدفع وارفع صورة السند')
      const updated = await db.serviceRequest.update({
        where: { id: requestId },
        data: { paymentMethod, paymentReceiptUrl: receiptUrl, status: 'pending_payment_confirm' },
      })
      await db.notification.create({
        data: { userId: me.id, title: 'تم رفع سند الدفع', body: `سند الدفع للطلب ${r.trackingNumber} بانتظار تأكيد الأدمن.`, type: 'info' },
      })
      return json({ ok: true, request: updated })
    }
    if (action === 'message') {
      if (!message) return jsonError('اكتب الرسالة')
      await db.requestMessage.create({
        data: { requestId, fromUserId: me.id, message },
      })
      return json({ ok: true })
    }
    return jsonError('إجراء غير معروف')
  })
}
