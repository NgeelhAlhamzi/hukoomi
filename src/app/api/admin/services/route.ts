import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { canonicalRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const services = await db.service.findMany({ orderBy: { code: 'asc' } })
    return json({
      services: services.map((s) => ({
        id: s.id, code: s.code, name: s.name, type: s.type, duration: s.duration,
        validity: s.validity, price: s.price, requiresOfficeVisit: s.requiresOfficeVisit,
        documents: JSON.parse(s.documents), features: JSON.parse(s.features),
        notes: s.notes, iconName: s.iconName, adminRole: s.adminRole,
      })),
    })
  })
}

export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { code, name, type, duration, price, documents, features } = body as {
      code?: string; name?: string; type?: string; duration?: string; price?: string;
      documents?: string[]; features?: string[]
    }
    if (!code || !name) return jsonError('الكود والاسم مطلوبان')
    const existing = await db.service.findUnique({ where: { code } })
    if (existing) return jsonError('كود الخدمة موجود مسبقاً', 409)
    const svc = await db.service.create({
      data: {
        code, name, type: type || 'online_full', duration: duration || 'يتم التأكيد',
        price: price || 'يتم التأكيد من المكتب',
        documents: JSON.stringify(documents || []), features: JSON.stringify(features || []),
        requiresOfficeVisit: type === 'in_person_once',
      },
    })
    await db.activityLog.create({ data: { userId: me.id, action: 'service_create', details: `إضافة خدمة ${name}` } })
    return json({ ok: true, service: svc })
  })
}

export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { serviceId, price, name, duration } = body as {
      serviceId?: string; price?: string; name?: string; duration?: string
    }
    if (!serviceId) return jsonError('حدد الخدمة')
    const s = await db.service.findUnique({ where: { id: serviceId } })
    if (!s) return jsonError('الخدمة غير موجودة', 404)
    const updated = await db.service.update({
      where: { id: serviceId },
      data: {
        price: price ?? s.price,
        name: name ?? s.name,
        duration: duration ?? s.duration,
      },
    })
    await db.activityLog.create({ data: { userId: me.id, action: 'service_edit', details: `تعديل خدمة ${updated.name}` } })
    return json({ ok: true, service: updated })
  })
}

export async function DELETE(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const { serviceId } = await req.json() as { serviceId?: string }
    if (!serviceId) return jsonError('حدد الخدمة')
    const s = await db.service.findUnique({ where: { id: serviceId } })
    if (!s) return jsonError('الخدمة غير موجودة', 404)
    await db.service.delete({ where: { id: serviceId } })
    await db.activityLog.create({ data: { userId: me.id, action: 'service_delete', details: `حذف خدمة ${s.name}` } })
    return json({ ok: true })
  })
}
