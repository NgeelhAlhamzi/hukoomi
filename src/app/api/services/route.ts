import { supabase } from '@/lib/supabase'
import { SERVICES_SEED } from '@/lib/constants'
import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'

// Match a service title from the DB to its seed metadata (documents, features,
// notes, validity, type, iconName, adminRole, code) by scanning for keywords.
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

// Escape special ILIKE pattern characters (% and _) so the user's search
// string is treated literally.
function escapeIlike(s: string): string {
  return s.replace(/[%_\\]/g, '\\$&')
}

export async function GET(req: NextRequest) {
  try {
    const searchParam = req.nextUrl.searchParams.get('search')?.trim() || ''

    let query = supabase
      .from('services')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: true })

    // Apply search filter on title using ILIKE.
    // Empty search returns all services.
    if (searchParam) {
      const escaped = escapeIlike(searchParam)
      query = query.ilike('title', `%${escaped}%`)
    }

    const { data, error } = await query

    if (error) {
      console.error('Services error:', error.message)
      return NextResponse.json({ services: [] })
    }

    // Load all service requirements from settings table (stored as JSON)
    const { data: reqSettings } = await supabase
      .from('settings')
      .select('key, value')
      .like('key', 'service_req:%')
    const reqMap: Record<string, Record<string, { key: string; label: string; required: boolean; note?: string }[]>> = {}
    if (reqSettings) {
      for (const s of reqSettings as { key: string; value: string }[]) {
        const serviceId = s.key.replace('service_req:', '')
        try {
          const parsed = JSON.parse(s.value)
          if (parsed && typeof parsed === 'object') {
            reqMap[serviceId] = parsed
          }
        } catch { /* ignore */ }
      }
    }

    // Load all service submission methods from settings table
    const { data: methodSettings } = await supabase
      .from('settings')
      .select('key, value')
      .like('key', 'service_method:%')
    const methodMap: Record<string, string> = {}
    if (methodSettings) {
      for (const s of methodSettings as { key: string; value: string }[]) {
        const serviceId = s.key.replace('service_method:', '')
        methodMap[serviceId] = s.value
      }
    }

    // Map DB rows to the ServiceDTO shape the frontend expects.
    const mapped = (data || []).map((s: Record<string, unknown>) => {
      const title = (s.title as string) || (s.name as string) || ''
      const seed = findSeedByTitle(title)
      const priceNum = typeof s.price === 'number' ? s.price : null
      const durationDays = typeof s.duration_days === 'number' ? s.duration_days : null
      const serviceId = s.id as string

      // Documents per request type: load from settings (admin-edited) or use seed defaults
      let docsPerType: Record<string, { key: string; label: string; required: boolean; note?: string }[]> = {}
      if (reqMap[serviceId]) {
        docsPerType = reqMap[serviceId]
      } else if (seed?.code === 'ID-CARD') {
        // Default ID card docs
        docsPerType = {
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
        }
      } else if (seed?.code === 'PASSPORT') {
        // Default passport docs
        docsPerType = {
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
        }
      }

      // required_docs from DB (may be array, string, or null) — used for flat documents list
      let docs: string[] = []
      const rawDocs = s.required_docs as unknown
      if (Array.isArray(rawDocs)) {
        docs = rawDocs.filter((d): d is string => typeof d === 'string')
      } else if (typeof rawDocs === 'string' && rawDocs.trim().startsWith('[')) {
        try {
          const parsed = JSON.parse(rawDocs)
          if (Array.isArray(parsed)) docs = parsed.filter((d): d is string => typeof d === 'string')
        } catch { /* ignore */ }
      } else if (typeof rawDocs === 'string' && rawDocs.trim()) {
        docs = rawDocs.split(/[,،\n]/).map((d) => d.trim()).filter(Boolean)
      }
      // If no flat docs but we have docsPerType, flatten it
      if (docs.length === 0 && Object.keys(docsPerType).length > 0) {
        const allDocs = new Set<string>()
        for (const type of Object.keys(docsPerType)) {
          for (const d of docsPerType[type]) {
            allDocs.add(d.label)
          }
        }
        docs = Array.from(allDocs)
      }

      return {
        id: s.id as string,
        code: (s.code as string) || seed?.code || title,
        name: title,
        title,
        description: (s.description as string) || null,
        type: seed?.type || 'in_person_once',
        submissionMethod: methodMap[serviceId] || (seed?.code === 'ID-CARD' ? 'in_person_once' : (seed?.requiresOfficeVisit ? 'in_person_once' : 'online_only')),
        duration: durationDays ? `${durationDays} أيام` : (s.duration as string) || (seed?.duration || 'يتم التأكيد من المكتب'),
        duration_days: durationDays,
        validity: seed?.validity ?? null,
        // Price: if DB has a real price (>0), show it. If 0 or null, use seed price
        // (e.g., TRAFFIC = "مجاني للاستعلام", TAX = "يتم التأكيد من المكتب").
        price: priceNum !== null && priceNum > 0
          ? `${priceNum} ريال`
          : (seed?.price || 'يتم التأكيد من المكتب'),
        priceNumber: priceNum,
        requiresOfficeVisit: seed?.requiresOfficeVisit ?? true,
        documents: docs.length > 0 ? docs : (seed?.documents ?? []),
        docsPerType,
        features: seed?.features ?? [],
        notes: seed?.notes ?? null,
        iconName: seed?.iconName || 'FileText',
        adminRole: seed?.adminRole || 'admin_general',
        department: (s.department as string) || seed?.adminRole || 'general',
        required_documents: docs,
        required_docs: s.required_docs,
        icon: seed?.iconName || 'FileText',
        is_active: s.is_active,
      }
    })

    return NextResponse.json({ services: mapped })
  } catch (e) {
    console.error('Services catch:', e)
    return NextResponse.json({ services: [] })
  }
}
