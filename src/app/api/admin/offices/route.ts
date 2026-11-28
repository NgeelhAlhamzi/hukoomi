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
    const offices = await db.office.findMany({ orderBy: { city: 'asc' }, include: { service: true } })
    return json({
      offices: offices.map((o) => ({
        id: o.id, name: o.name, city: o.city, serviceCode: o.serviceCode,
        serviceName: o.service.name, address: o.address, phone: o.phone,
        manager: o.manager, notes: o.notes, confirmed: o.confirmed,
      })),
    })
  })
}

export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { officeId, address, phone, manager, notes } = body as {
      officeId?: string; address?: string; phone?: string; manager?: string; notes?: string
    }
    if (!officeId) return jsonError('حدد المكتب')
    const o = await db.office.findUnique({ where: { id: officeId } })
    if (!o) return jsonError('المكتب غير موجود', 404)
    const updated = await db.office.update({
      where: { id: officeId },
      data: {
        address: address ?? o.address,
        phone: phone ?? o.phone,
        manager: manager ?? o.manager,
        notes: notes ?? o.notes,
        confirmed: true,
      },
    })
    await db.activityLog.create({
      data: { userId: me.id, action: 'office_edit', details: `تعديل بيانات مكتب ${updated.name} (${updated.city})` },
    })
    return json({ ok: true, office: updated })
  })
}
