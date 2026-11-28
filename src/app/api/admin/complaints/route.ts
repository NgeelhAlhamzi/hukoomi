import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { canonicalRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

// GET all complaints (general admin only)
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const typeFilter = req.nextUrl.searchParams.get('type')
    const statusFilter = req.nextUrl.searchParams.get('status')
    const where: { type?: string; status?: string } = {}
    if (typeFilter && typeFilter !== 'all') where.type = typeFilter
    if (statusFilter && statusFilter !== 'all') where.status = statusFilter

    const complaints = await db.complaint.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { user: true },
    })
    return json({
      complaints: complaints.map((c) => ({
        id: c.id,
        trackingNumber: c.trackingNumber,
        type: c.type,
        officeName: c.officeName,
        city: c.city,
        description: c.description,
        attachmentPath: c.attachmentPath,
        isSecret: c.isSecret,
        status: c.status,
        adminResponse: c.adminResponse,
        citizenName: c.isSecret ? 'مواطن سري' : (c.user?.name || 'غير معروف'),
        citizenPhone: c.isSecret ? 'سري' : (c.user?.phone || '—'),
        createdAt: c.createdAt.toISOString(),
      })),
    })
  })
}

// PATCH update complaint status / respond
export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { complaintId, action, response } = body as { complaintId?: string; action?: string; response?: string }
    if (!complaintId || !action) return jsonError('حدد الشكوى والإجراء')

    const c = await db.complaint.findUnique({ where: { id: complaintId } })
    if (!c) return jsonError('الشكوى غير موجودة', 404)

    let newStatus = c.status
    if (action === 'resolve') newStatus = 'resolved'
    else if (action === 'in_progress') newStatus = 'in_progress'
    else if (action === 'respond') {
      if (!response) return jsonError('اكتب الرد')
      newStatus = 'in_progress'
    } else {
      return jsonError('إجراء غير صحيح')
    }

    await db.complaint.update({
      where: { id: complaintId },
      data: { status: newStatus, adminResponse: response || c.adminResponse },
    })

    if (c.userId) {
      await db.notification.create({
        data: {
          userId: c.userId,
          title: 'تحديث على شكواك',
          body: action === 'resolve' ? `شكواك ${c.trackingNumber} تم حلها.` : `رد الأدمن على شكواك ${c.trackingNumber}: ${response || ''}`.slice(0, 120),
          type: 'info',
        },
      })
    }

    await db.activityLog.create({
      data: { userId: me.id, action: `complaint_${action}`, details: c.trackingNumber },
    })
    return json({ ok: true, status: newStatus })
  })
}
