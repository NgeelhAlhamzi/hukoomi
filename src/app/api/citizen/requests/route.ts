import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { SERVICE_STEPS } from '@/lib/types'

export const runtime = 'nodejs'

// GET citizen requests (optionally filter by status / drafts)
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const status = req.nextUrl.searchParams.get('status')
    const drafts = req.nextUrl.searchParams.get('drafts')
    const where: { userId: string; status?: string; isDraft?: boolean } = { userId: me.id }
    if (status && status !== 'all') where.status = status
    if (drafts === 'only') where.isDraft = true
    else if (drafts === 'exclude') where.isDraft = false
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
        isDraft: r.isDraft,
        requestType: r.requestType,
        formData: r.formData,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
        steps: r.steps.map((s) => ({
          id: s.id, stepNumber: s.stepNumber, title: s.title, phase: s.phase, status: s.status,
        })),
      })),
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
      draft = body.draft || false
    }

    if (!serviceCode) return jsonError('حدد الخدمة')
    const service = await db.service.findUnique({ where: { code: serviceCode } })
    if (!service) return jsonError('الخدمة غير موجودة', 404)
    const validCities = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين']
    const reqCity = city && validCities.includes(city) ? city : me.city

    // Generate HUK-2026-XXX tracking number (sequential per year)
    const year = new Date().getFullYear()
    const prefix = `HUK-${year}-`
    const count = await db.serviceRequest.count({ where: { trackingNumber: { startsWith: prefix } } })
    const seq = String(count + 1).padStart(3, '0')
    const tracking = `${prefix}${seq}`

    const stepsDef = SERVICE_STEPS[serviceCode]
    const status = draft ? 'draft' : 'reviewing'
    const firstStep = draft ? 'مسودة' : (stepsDef.online[0] ?? 'قيد المراجعة')
    const progress = draft ? 5 : 20

    const newReq = await db.serviceRequest.create({
      data: {
        trackingNumber: tracking,
        userId: me.id,
        serviceId: service.id,
        serviceCode: service.code,
        city: reqCity,
        status,
        progress,
        currentStep: firstStep,
        formData: formDataJson,
        isDraft: draft,
        requestType,
      },
    })

    // Save attachments to /public/uploads
    for (const { key, file } of files) {
      try {
        const arrayBuffer = await file.arrayBuffer()
        const buffer = Buffer.from(arrayBuffer)
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
        const fileName = `${newReq.id}_${key}_${Date.now()}_${safeName}`
        // write to public/uploads
        const { writeFile, mkdir } = await import('fs/promises')
        const path = await import('path')
        const uploadsDir = path.join(process.cwd(), 'public', 'uploads')
        await mkdir(uploadsDir, { recursive: true })
        await writeFile(path.join(uploadsDir, fileName), buffer)
        const filePath = `/uploads/${fileName}`
        await db.requestAttachment.create({
          data: {
            requestId: newReq.id,
            fieldKey: key,
            fileName: file.name,
            filePath,
            fileType: file.type || null,
          },
        })
      } catch {
        // ignore file errors - request still created
      }
    }

    // Create steps (only for non-draft)
    if (!draft) {
      let stepNum = 1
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

      // Notify citizen
      await db.notification.create({
        data: {
          userId: me.id,
          title: 'تم استلام طلبك',
          body: `طلب ${service.name} برقم ${tracking} قيد المراجعة.`,
          type: 'info',
        },
      })
    }
    await db.activityLog.create({
      data: { userId: me.id, action: 'request_create', details: `${draft ? 'مسودة' : 'طلب جديد'} ${service.code} - ${tracking}` },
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
