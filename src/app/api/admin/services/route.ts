import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { isAdminRole, canonicalRole } from '@/lib/role-routing'
import { SERVICES_SEED } from '@/lib/constants'

export const runtime = 'nodejs'

// Match a service title from the DB to its seed metadata (code, type, etc.)
function findSeedByTitle(title: string) {
  const t = (title || '').trim()
  if (/جواز/.test(t)) return SERVICES_SEED.find((s) => s.code === 'PASSPORT')
  if (/بطاقة/.test(t)) return SERVICES_SEED.find((s) => s.code === 'ID-CARD')
  if (/رخصة/.test(t)) return SERVICES_SEED.find((s) => s.code === 'LICENSE')
  if (/سجل\s*تجاري|تجاري/.test(t)) return SERVICES_SEED.find((s) => s.code === 'BUSINESS')
  if (/مخالفات/.test(t)) return SERVICES_SEED.find((s) => s.code === 'TRAFFIC')
  if (/ضرائب|ضريبة/.test(t)) return SERVICES_SEED.find((s) => s.code === 'TAX')
  return undefined
}

// Map admin role to the service titles they can manage
function allowedServiceTitlesForAdmin(role: string): string[] | null {
  const r = canonicalRole(role)
  if (r === 'admin_general') return null // all services
  if (r === 'admin_passport') return ['جواز سفر', 'جواز']
  if (r === 'admin_idcard') return ['بطاقة شخصية', 'بطاقة']
  if (r === 'admin_traffic') return ['رخصة قيادة', 'رخصة', 'مخالفات مرور', 'مخالفات']
  if (r === 'admin_business') return ['سجل تجاري', 'سجل']
  if (r === 'tax_admin') return ['ضرائب', 'سداد الضرائب']
  return []
}

export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || !isAdminRole(me.role)) return jsonError('غير مصرح', 401)

    const { data, error } = await supabase
      .from('services')
      .select('*')
      .order('created_at', { ascending: true })

    if (error) {
      console.error('admin/services GET error:', error.message)
      return jsonError('فشل تحميل الخدمات', 500)
    }

    // Filter services by admin role (general admin sees all, service admins see their own only)
    const allowedTitles = allowedServiceTitlesForAdmin(me.role)
    const filtered = allowedTitles === null
      ? (data || [])
      : (data || []).filter((s: Record<string, unknown>) => {
          const title = (s.title as string) || ''
          return (allowedTitles as string[]).some(t => title.includes(t))
        })

    const services = filtered.map((s: Record<string, unknown>) => {
      const title = (s.title as string) || ''
      const seed = findSeedByTitle(title)
      const priceNum = typeof s.price === 'number' ? s.price : null
      const durationDays = typeof s.duration_days === 'number' ? s.duration_days : null
      return {
        id: s.id as string,
        code: seed?.code || title,
        name: title,
        title,
        type: seed?.type || 'in_person_once',
        duration: durationDays ? `${durationDays} أيام` : (seed?.duration || 'يتم التأكيد من المكتب'),
        duration_days: durationDays,
        validity: seed?.validity ?? null,
        price: priceNum !== null && priceNum > 0
          ? `${priceNum} ريال`
          : (seed?.price || 'يتم التأكيد من المكتب'),
        priceNumber: priceNum,
        requiresOfficeVisit: seed?.requiresOfficeVisit ?? true,
        documents: seed?.documents ?? [],
        features: seed?.features ?? [],
        notes: seed?.notes ?? null,
        iconName: seed?.iconName || 'FileText',
        adminRole: seed?.adminRole || 'admin_general',
        is_active: s.is_active,
      }
    })

    return json({ services })
  })
}

export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { name, price, duration_days, description } = body as {
      name?: string; price?: number; duration_days?: number; description?: string
    }
    if (!name) return jsonError('اسم الخدمة مطلوب')

    const { data, error } = await supabase
      .from('services')
      .insert({
        title: name,
        description: description || null,
        price: typeof price === 'number' ? price : 0,
        duration_days: typeof duration_days === 'number' ? duration_days : 0,
        is_active: true,
      })
      .select('id, title')
      .single()

    if (error) {
      console.error('admin/services POST error:', error.message)
      return jsonError('فشل إضافة الخدمة', 500)
    }

    try {
      await supabase.from('audit_logs').insert({
        user_id: me.id,
        action: 'service_create',
        details: `إضافة خدمة ${name}`,
      })
    } catch { /* ignore */ }

    return json({ ok: true, service: data })
  })
}

export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { serviceId, price, name, duration_days } = body as {
      serviceId?: string; price?: number; name?: string; duration_days?: number
    }
    if (!serviceId) return jsonError('حدد الخدمة')

    const update: Record<string, unknown> = {}
    if (typeof price === 'number') update.price = price
    if (name) update.title = name
    if (typeof duration_days === 'number') update.duration_days = duration_days

    const { data, error } = await supabase
      .from('services')
      .update(update)
      .eq('id', serviceId)
      .select('id, title, price')
      .single()

    if (error) {
      console.error('admin/services PATCH error:', error.message)
      return jsonError('فشل تحديث الخدمة', 500)
    }

    try {
      await supabase.from('audit_logs').insert({
        user_id: me.id,
        action: 'service_edit',
        details: `تعديل خدمة ${data.title} - السعر: ${data.price}`,
      })
    } catch { /* ignore */ }

    return json({ ok: true, service: data })
  })
}

export async function DELETE(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const { serviceId } = await req.json() as { serviceId?: string }
    if (!serviceId) return jsonError('حدد الخدمة')

    const { data: s } = await supabase
      .from('services')
      .select('title')
      .eq('id', serviceId)
      .single()

    const { error } = await supabase
      .from('services')
      .delete()
      .eq('id', serviceId)

    if (error) {
      console.error('admin/services DELETE error:', error.message)
      return jsonError('فشل حذف الخدمة', 500)
    }

    try {
      await supabase.from('audit_logs').insert({
        user_id: me.id,
        action: 'service_delete',
        details: `حذف خدمة ${s?.title || serviceId}`,
      })
    } catch { /* ignore */ }

    return json({ ok: true })
  })
}
