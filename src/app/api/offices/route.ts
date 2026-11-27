import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { json, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const city = req.nextUrl.searchParams.get('city')
    const serviceCode = req.nextUrl.searchParams.get('serviceCode')
    const where: { city?: string; serviceCode?: string } = {}
    if (city) where.city = city
    if (serviceCode) where.serviceCode = serviceCode
    const offices = await db.office.findMany({
      where,
      orderBy: { city: 'asc' },
      include: { service: true },
    })
    return json({
      offices: offices.map((o) => ({
        id: o.id, name: o.name, city: o.city, serviceCode: o.serviceCode,
        serviceName: o.service.name,
        address: o.address, phone: o.phone, manager: o.manager, notes: o.notes, confirmed: o.confirmed,
      })),
    })
  })
}
