import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { json, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const city = req.nextUrl.searchParams.get('city')
    const where = city ? { city } : {}
    const services = await db.service.findMany({ orderBy: { code: 'asc' } })
    const offices = await db.office.findMany({ where })
    return json({
      services: services.map((s) => ({
        id: s.id,
        code: s.code,
        name: s.name,
        type: s.type,
        duration: s.duration,
        validity: s.validity,
        price: s.price,
        requiresOfficeVisit: s.requiresOfficeVisit,
        documents: JSON.parse(s.documents),
        features: JSON.parse(s.features),
        notes: s.notes,
        iconName: s.iconName,
        adminRole: s.adminRole,
      })),
      offices: offices.map((o) => ({
        id: o.id,
        name: o.name,
        city: o.city,
        serviceCode: o.serviceCode,
        address: o.address,
        phone: o.phone,
        manager: o.manager,
        notes: o.notes,
        confirmed: o.confirmed,
      })),
    })
  })
}
