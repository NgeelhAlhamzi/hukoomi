import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { json, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// Infer service_code from office name (the offices table has no service_code column).
// - "جواز"          → PASSPORT
// - "أحوال" / "بطاقة" → ID-CARD
// - "تجاري" / "سجل"  → BUSINESS
// - "رخص"            → LICENSE  (more specific than مرور, check first)
// - "مرور" / "سير"   → TRAFFIC
function inferServiceCode(name: string): string {
  const n = name || ''
  if (n.includes('جواز') || n.includes('هجرة') || n.includes('جنسية')) return 'PASSPORT'
  if (n.includes('أحوال') || n.includes('السجل المدني') || n.includes('بطاقة')) return 'ID-CARD'
  if (n.includes('تجاري') || n.includes('السجل التجاري')) return 'BUSINESS'
  if (n.includes('رخص')) return 'LICENSE'
  if (n.includes('مرور') || n.includes('سير')) return 'TRAFFIC'
  return 'GENERAL'
}

const SERVICE_NAME: Record<string, string> = {
  PASSPORT: 'جواز السفر',
  'ID-CARD': 'البطاقة الشخصية',
  LICENSE: 'رخصة القيادة',
  TRAFFIC: 'مخالفات مرور',
  BUSINESS: 'السجل التجاري',
  GENERAL: 'عام',
}

// GET list of offices, optional city / serviceCode filter.
// public.offices columns: id, name, city, address, phone, created_at (no service_code).
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const city = req.nextUrl.searchParams.get('city')
    const serviceCode = req.nextUrl.searchParams.get('serviceCode')

    let query = supabase
      .from('offices')
      .select('id, name, city, address, phone, created_at')
      .order('city', { ascending: true })

    if (city) query = query.eq('city', city)

    const { data, error } = await query

    if (error) {
      console.error('offices GET:', error.message)
      return json({ offices: [] })
    }

    let offices = (data || []).map((o: {
      id: string
      name: string
      city: string
      address: string | null
      phone: string | null
      created_at: string
    }) => {
      const inferredCode = inferServiceCode(o.name)
      return {
        id: o.id,
        name: o.name,
        city: o.city,
        serviceCode: inferredCode,
        serviceName: SERVICE_NAME[inferredCode] || 'عام',
        address: o.address || 'يتم التأكيد من المكتب',
        phone: o.phone || 'يتم التأكيد من المكتب',
        manager: null,
        notes: null,
        confirmed: true,
      }
    })

    if (serviceCode) {
      offices = offices.filter((o: { serviceCode: string }) => o.serviceCode === serviceCode)
    }

    return json({ offices })
  })
}
