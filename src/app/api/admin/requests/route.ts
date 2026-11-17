import { NextRequest } from 'next/server'
import type { Prisma } from '@prisma/client'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// GET all requests filtered by admin's service + optional city/status
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || !me.role.startsWith('admin_')) return jsonError('غير مصرح', 401)

    const serviceCode = req.nextUrl.searchParams.get('serviceCode')
    const city = req.nextUrl.searchParams.get('city')
    const status = req.nextUrl.searchParams.get('status')
    const search = req.nextUrl.searchParams.get('search')

    // General admin sees all; specific admins see only their services (may be multiple)
    const where: Prisma.ServiceRequestWhereInput = {}
    if (me.role !== 'admin_general') {
      const svcs = await db.service.findMany({ where: { adminRole: me.role } })
      const codes = svcs.map((s) => s.code)
      if (codes.length === 1) where.serviceCode = codes[0]
      else if (codes.length > 1) where.serviceCode = { in: codes }
    }
    if (serviceCode && serviceCode !== 'all') where.serviceCode = serviceCode
    if (city && city !== 'all') where.city = city
    if (status && status !== 'all') where.status = status
    if (search) {
      where.OR = [
        { trackingNumber: { contains: search } },
        { user: { name: { contains: search } } },
        { user: { phone: { contains: search } } },
      ]
    }

    const requests = await db.serviceRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        service: true,
        user: true,
        steps: { orderBy: { stepNumber: 'asc' } },
        messages: { orderBy: { createdAt: 'desc' }, take: 50 },
      },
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
        paymentReceiptUrl: r.paymentReceiptUrl,
        paymentConfirmed: r.paymentConfirmed,
        citizenName: r.user.name,
        citizenPhone: r.user.phone,
        citizenIdNumber: r.user.idNumber,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
        steps: r.steps.map((s) => ({
          id: s.id, stepNumber: s.stepNumber, title: s.title, phase: s.phase, status: s.status,
        })),
        messages: r.messages.map((m) => ({
          id: m.id, message: m.message, fromAdminId: m.fromAdminId, fromUserId: m.fromUserId,
          createdAt: m.createdAt.toISOString(),
        })),
      })),
    })
  })
}

// PATCH admin actions on request
export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || !me.role.startsWith('admin_')) return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { requestId, action, rejectReason, message } = body as {
      requestId?: string; action?: string; rejectReason?: string; message?: string
    }
    if (!requestId || !action) return jsonError('حدد الطلب والإجراء')
    const r = await db.serviceRequest.findUnique({
      where: { id: requestId },
      include: { service: true, steps: { orderBy: { stepNumber: 'asc' } } },
    })
    if (!r) return jsonError('الطلب غير موجود', 404)

    // Permission check: non-general admin can only act on their service
    if (me.role !== 'admin_general' && r.service.adminRole !== me.role) {
      return jsonError('ممنوع - ليس لديك صلاحية على هذا الطلب', 403)
    }

    const total = r.steps.length
    const doneCount = r.steps.filter((s) => s.status === 'done').length

    let newStatus = r.status
    let newProgress = r.progress
    let newCurrentStep = r.currentStep
    const newSteps = [...r.steps]

    const setStepStatus = (idx: number, status: string) => {
      if (newSteps[idx]) newSteps[idx].status = status
    }
    const markDoneUpTo = (count: number) => {
      for (let i = 0; i < newSteps.length; i++) {
        if (i < count) newSteps[i].status = 'done'
        else if (i === count) newSteps[i].status = 'in_progress'
        else newSteps[i].status = 'pending'
      }
    }

    if (action === 'accept') {
      newStatus = 'reviewing'
      newProgress = 25
      newCurrentStep = 'تم القبول - جهز الأوراق'
      markDoneUpTo(1)
      await db.notification.create({
        data: { userId: r.userId, title: 'تم قبول طلبك', body: `طلب ${r.trackingNumber} تم قبوله. أكمل الخطوات.`, type: 'accepted' },
      })
    } else if (action === 'reject') {
      newStatus = 'rejected'
      newProgress = 0
      newCurrentStep = 'مرفوض'
      await db.notification.create({
        data: { userId: r.userId, title: 'تم رفض طلبك', body: `طلب ${r.trackingNumber} رفض. السبب: ${rejectReason || 'ناقص أوراق'}`, type: 'rejected' },
      })
    } else if (action === 'fingerprint_done') {
      newStatus = 'ready_for_pickup'
      newProgress = 85
      newCurrentStep = 'جاهز للاستلام'
      markDoneUpTo(Math.max(doneCount, total - 1))
      setStepStatus(Math.max(0, total - 1), 'done')
      await db.notification.create({
        data: { userId: r.userId, title: 'تمت البصمة', body: `طلب ${r.trackingNumber} جاهز للاستلام.`, type: 'ready' },
      })
    } else if (action === 'ready') {
      newStatus = 'ready_for_pickup'
      newProgress = 85
      newCurrentStep = 'جاهز للاستلام'
      markDoneUpTo(total - 1)
      await db.notification.create({
        data: { userId: r.userId, title: 'طلبك جاهز للاستلام', body: `طلب ${r.trackingNumber} جاهز. راجع المكتب.`, type: 'ready' },
      })
    } else if (action === 'printed') {
      newStatus = 'completed'
      newProgress = 100
      newCurrentStep = 'تم'
      markDoneUpTo(total)
      await db.notification.create({
        data: { userId: r.userId, title: 'تم إصدار طلبك', body: `طلب ${r.trackingNumber} اكتمل بنجاح.`, type: 'accepted' },
      })
    } else if (action === 'complete') {
      newStatus = 'completed'
      newProgress = 100
      newCurrentStep = 'تم'
      markDoneUpTo(total)
      await db.notification.create({
        data: { userId: r.userId, title: 'تم إكمال الطلب', body: `طلب ${r.trackingNumber} اكتمل.`, type: 'accepted' },
      })
    } else if (action === 'confirm_payment') {
      const updated = await db.serviceRequest.update({
        where: { id: requestId },
        data: { paymentConfirmed: true, status: 'reviewing', progress: 40 },
      })
      await db.notification.create({
        data: { userId: r.userId, title: 'تم تأكيد الدفع', body: `تم تأكيد دفع طلب ${r.trackingNumber}.`, type: 'payment_confirmed' },
      })
      await db.activityLog.create({
        data: { userId: me.id, action: 'payment_confirm', details: `تأكيد دفع ${r.trackingNumber}` },
      })
      return json({ ok: true, request: updated })
    } else if (action === 'message') {
      if (!message) return jsonError('اكتب الرسالة')
      await db.requestMessage.create({
        data: { requestId, fromAdminId: me.id, message },
      })
      await db.notification.create({
        data: { userId: r.userId, title: 'رسالة من الأدمن', body: message.slice(0, 100), type: 'info' },
      })
      return json({ ok: true })
    } else {
      return jsonError('إجراء غير معروف')
    }

    const updated = await db.serviceRequest.update({
      where: { id: requestId },
      data: {
        status: newStatus,
        progress: newProgress,
        currentStep: newCurrentStep,
        rejectReason: action === 'reject' ? (rejectReason || 'ناقص أوراق') : null,
      },
    })
    // Update steps
    for (const s of newSteps) {
      await db.requestStep.update({ where: { id: s.id }, data: { status: s.status } })
    }
    await db.activityLog.create({
      data: { userId: me.id, action: `request_${action}`, details: `طلب ${r.trackingNumber}` },
    })
    return json({ ok: true, request: updated })
  })
}
