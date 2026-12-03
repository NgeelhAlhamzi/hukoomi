import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { isAdminRole, canonicalRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

// Default document requirements per service code + request type.
const DEFAULT_DOCS: Record<string, Record<string, { key: string; label: string; required: boolean; note?: string }[]>> = {
  'ID-CARD': {
    'أول مرة': [
      { key: 'birthCertificate', label: 'شهادة الميلاد', required: true },
      { key: 'fatherIdCard', label: 'بطاقة الأب لمن بلغ 16', required: true },
      { key: 'reference', label: 'تعريف', required: true },
      { key: 'bloodType', label: 'فصيلة الدم', required: true },
      { key: 'schoolCertificates', label: 'الشهادات المدرسية', required: true },
    ],
    'تجديد': [
      { key: 'oldIdCard', label: 'البطاقة القديمة', required: true },
    ],
    'بدل فاقد': [
      { key: 'lossReport', label: 'بلاغ فقدان', required: true },
      { key: 'oldIdCard', label: 'البطاقة القديمة (إن وجدت)', required: false },
    ],
    'بدل تالف': [
      { key: 'damagedIdCard', label: 'البطاقة التالفة', required: true },
    ],
  },
  'PASSPORT': {
    'جديد': [
      { key: 'idCardCopy', label: 'صورة البطاقة الشخصية', required: true },
      { key: 'photo4x6', label: 'صورة شخصية 4×6 خلفية بيضاء', required: true },
    ],
    'تجديد': [
      { key: 'idCardCopy', label: 'صورة البطاقة الشخصية', required: true },
      { key: 'oldPassport', label: 'الجواز القديم', required: true },
      { key: 'photo4x6', label: 'صورة شخصية 4×6 خلفية بيضاء', required: true },
    ],
    'بدل فاقد': [
      { key: 'idCardCopy', label: 'صورة البطاقة الشخصية', required: true },
      { key: 'lossReport', label: 'بلاغ فقدان من الشرطة', required: true },
      { key: 'photo4x6', label: 'صورة شخصية 4×6 خلفية بيضاء', required: true },
    ],
    'بدل تالف': [
      { key: 'idCardCopy', label: 'صورة البطاقة الشخصية', required: true },
      { key: 'damagedPassport', label: 'الجواز التالف', required: true },
      { key: 'photo4x6', label: 'صورة شخصية 4×6 خلفية بيضاء', required: true },
    ],
  },
}

function findCodeByTitle(title: string): string | null {
  const t = (title || '').trim()
  if (/جواز/.test(t)) return 'PASSPORT'
  if (/بطاقة/.test(t)) return 'ID-CARD'
  if (/رخصة/.test(t)) return 'LICENSE'
  if (/سجل\s*تجاري|تجاري/.test(t)) return 'BUSINESS'
  if (/مخالفات/.test(t)) return 'TRAFFIC'
  if (/ضرائب|ضريبة/.test(t)) return 'TAX'
  return null
}

// Settings key for storing service requirements as JSON
function reqKey(serviceId: string) {
  return `service_req:${serviceId}`
}

// GET service requirements (documents per request type) for a service
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    if (!isAdminRole(me.role)) return jsonError('ممنوع - ليس لديك صلاحية', 403)

    const serviceId = req.nextUrl.searchParams.get('serviceId')
    if (!serviceId) return jsonError('حدد الخدمة', 400)

    // Load the service
    const { data: svc, error: svcErr } = await supabase
      .from('services')
      .select('id, title, description, price, duration_days')
      .eq('id', serviceId)
      .limit(1)
    if (svcErr || !svc || svc.length === 0) {
      return jsonError('الخدمة غير موجودة', 404)
    }
    const service = svc[0] as {
      id: string; title: string; description: string | null
      price: number | null; duration_days: number | null
    }
    const code = findCodeByTitle(service.title)

    // Load requirements from settings table (stored as JSON string)
    let docsPerType: Record<string, { key: string; label: string; required: boolean; note?: string }[]> = {}
    const { data: setting } = await supabase
      .from('settings')
      .select('value')
      .eq('key', reqKey(serviceId))
      .limit(1)
    if (setting && setting.length > 0) {
      try {
        const parsed = JSON.parse((setting[0] as { value: string }).value)
        if (parsed && typeof parsed === 'object') {
          docsPerType = parsed
        }
      } catch { /* ignore */ }
    }
    // Load submission method from settings table
    let submissionMethod = code === 'ID-CARD' ? 'in_person_once' : 'in_person_once'
    const { data: methodSetting } = await supabase
      .from('settings')
      .select('value')
      .eq('key', `service_method:${serviceId}`)
      .limit(1)
    if (methodSetting && methodSetting.length > 0) {
      submissionMethod = (methodSetting[0] as { value: string }).value
    }
    // Fall back to seed defaults if no custom requirements saved
    if (Object.keys(docsPerType).length === 0 && code && DEFAULT_DOCS[code]) {
      docsPerType = DEFAULT_DOCS[code]
    }

    return json({
      service: {
        id: service.id,
        title: service.title,
        description: service.description,
        price: service.price,
        durationDays: service.duration_days,
        code,
        submissionMethod,
      },
      docsPerType,
      submissionMethod,
    })
  })
}

// PATCH update service requirements
export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    if (!isAdminRole(me.role)) return jsonError('ممنوع - ليس لديك صلاحية', 403)

    const body = await req.json()
    const { serviceId, description, price, durationDays, docsPerType, submissionMethod, title } = body as {
      serviceId?: string
      description?: string
      price?: number
      durationDays?: number
      docsPerType?: Record<string, { key: string; label: string; required: boolean; note?: string }[]>
      submissionMethod?: string
      title?: string
    }
    if (!serviceId) return jsonError('حدد الخدمة', 400)

    // Permission check
    const role = canonicalRole(me.role)
    if (role !== 'admin_general') {
      const { data: svc } = await supabase
        .from('services')
        .select('title')
        .eq('id', serviceId)
        .limit(1)
      if (!svc || svc.length === 0) return jsonError('الخدمة غير موجودة', 404)
      const code = findCodeByTitle((svc[0] as { title: string }).title)
      const roleMatches =
        (role === 'admin_passport' && code === 'PASSPORT') ||
        (role === 'admin_idcard' && code === 'ID-CARD') ||
        (role === 'admin_traffic' && (code === 'TRAFFIC' || code === 'LICENSE')) ||
        (role === 'admin_business' && code === 'BUSINESS')
      if (!roleMatches) return jsonError('ممنوع - ليس لديك صلاحية على هذه الخدمة', 403)
    }

    // Update service basic info (title, description, price, duration)
    const svcUpdate: Record<string, unknown> = {}
    if (title !== undefined && title.trim()) svcUpdate.title = title.trim()
    if (description !== undefined) svcUpdate.description = description
    if (typeof price === 'number') svcUpdate.price = price
    if (typeof durationDays === 'number') svcUpdate.duration_days = durationDays
    if (Object.keys(svcUpdate).length > 0) {
      const { error: svcErr } = await supabase
        .from('services')
        .update(svcUpdate)
        .eq('id', serviceId)
      if (svcErr) {
        console.error('service-requirements PATCH svc error:', svcErr.message)
        return jsonError('فشل تحديث الخدمة: ' + svcErr.message, 500)
      }
    }

    // Save submission method to settings table
    if (submissionMethod !== undefined && (submissionMethod === 'in_person_once' || submissionMethod === 'online_only')) {
      const methodKey = `service_method:${serviceId}`
      const { data: existingMethod } = await supabase
        .from('settings')
        .select('id')
        .eq('key', methodKey)
        .limit(1)
      if (existingMethod && existingMethod.length > 0) {
        await supabase.from('settings').update({ value: submissionMethod, updated_at: new Date().toISOString() }).eq('key', methodKey)
      } else {
        await supabase.from('settings').insert({ key: methodKey, value: submissionMethod })
      }
    }

    // Save document requirements to settings table as JSON string
    if (docsPerType !== undefined) {
      const jsonStr = JSON.stringify(docsPerType)
      // Check if the setting already exists
      const { data: existing } = await supabase
        .from('settings')
        .select('id')
        .eq('key', reqKey(serviceId))
        .limit(1)
      if (existing && existing.length > 0) {
        // Update existing
        const { error: updErr } = await supabase
          .from('settings')
          .update({ value: jsonStr, updated_at: new Date().toISOString() })
          .eq('key', reqKey(serviceId))
        if (updErr) {
          console.error('service-requirements PATCH settings update error:', updErr.message)
          return jsonError('فشل حفظ المتطلبات: ' + updErr.message, 500)
        }
      } else {
        // Insert new
        const { error: insErr } = await supabase
          .from('settings')
          .insert({ key: reqKey(serviceId), value: jsonStr })
        if (insErr) {
          console.error('service-requirements PATCH settings insert error:', insErr.message)
          return jsonError('فشل حفظ المتطلبات: ' + insErr.message, 500)
        }
      }
    }

    // Audit log
    try {
      await supabase.from('audit_logs').insert({
        user_id: me.id,
        action: 'service_requirements_edit',
        details: `تعديل متطلبات خدمة ${serviceId}`,
      })
    } catch { /* ignore */ }

    return json({ ok: true })
  })
}
