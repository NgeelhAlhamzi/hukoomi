// =====================================================================
// Hukoomi AI Agent — Tools (Function Calling)
// Each tool fetches real data from Supabase via the same APIs the UI uses.
// All tools verify ownership and permissions server-side.
// =====================================================================

import { supabase } from './supabase'
import { statusLabel, statusPercent } from './status'
import { SERVICES_SEED } from './constants'

// ---- Tool definitions (for GLM Function Calling) ----
export const TOOL_DEFINITIONS = [
  {
    type: 'function',
    function: {
      name: 'search_services',
      description: 'ابحث عن الخدمات الحكومية المتاحة. استخدمها عندما يريد المستخدم معرفة الخدمات أو يبحث عن خدمة معينة.',
      parameters: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'كلمة البحث (مثال: جواز، بطاقة، رخصة)' },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_service_details',
      description: 'احصل على تفاصيل خدمة معينة: السعر، المدة، المتطلبات، نوع الطلب. استخدمها عند السؤال عن خدمة محددة.',
      parameters: {
        type: 'object',
        properties: {
          service_keyword: { type: 'string', description: 'كلمة من اسم الخدمة (جواز، بطاقة، رخصة، سجل، مخالفات، ضرائب)' },
        },
        required: ['service_keyword'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_offices',
      description: 'اعرض المكاتب الحكومية في مدينة معينة. استخدمها عند السؤال عن عنوان أو موقع مكتب.',
      parameters: {
        type: 'object',
        properties: {
          city: { type: 'string', description: 'اسم المدينة (المكلا، عدن، صنعاء، إب، تعز، أبين)' },
        },
        required: ['city'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_my_requests',
      description: 'اعرض طلبات المستخدم الحالية. استخدمها عند "طلباتي" أو "وين وصلت معاملتي" أو "اشتي اشوف طلباتي". تتطلب تسجيل دخول.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_request_details',
      description: 'احصل على تفاصيل طلب معين برقم التتبع. استخدمها عند "شوف لي HUK-..." أو "وين وصل طلبي". تتطلب تسجيل دخول.',
      parameters: {
        type: 'object',
        properties: {
          tracking_number: { type: 'string', description: 'رقم التتبع (مثال: HUK-2026-001)' },
        },
        required: ['tracking_number'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_request_missing_documents',
      description: 'اعرض المستندات الناقصة في طلب معين. استخدمها عند "ايش ناقصني" أو "شيك على أوراقي". تتطلب تسجيل دخول.',
      parameters: {
        type: 'object',
        properties: {
          tracking_number: { type: 'string', description: 'رقم التتبع (اختياري إذا كان هناك طلب واحد محدد)' },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_notifications',
      description: 'اعرض إشعارات المستخدم. استخدمها عند "اشوف إشعاراتي" أو "وصلني شي". تتطلب تسجيل دخول.',
      parameters: { type: 'object', properties: {} },
    },
  },
]

// ---- Tool implementations ----
// Each returns a unified contract: { success, data, error_code, user_message, meta }

type ToolResult = {
  success: boolean
  data: unknown
  error_code: string | null
  user_message: string | null
  meta: Record<string, unknown>
}

// Normalize Arabic text for matching
function normalizeArabic(input: string): string {
  if (!input) return ''
  let s = input
  s = s.replace(/[\u064B-\u065F\u0670]/g, '')
  s = s.replace(/[إأآ]/g, 'ا')
  s = s.replace(/ى/g, 'ي')
  s = s.replace(/ة/g, 'ه')
  s = s.replace(/ؤ/g, 'و')
  s = s.replace(/ئ/g, 'ي')
  s = s.replace(/\u0640/g, '')
  return s.toLowerCase().trim()
}

// Find service by keyword
function findServiceByKeyword(keyword: string, services: Array<{ id: string; title: string; description: string | null; price: number | null; duration_days: number | null; required_docs: string | string[] | null; is_active: boolean }>) {
  const norm = normalizeArabic(keyword)
  return services.find((s) => {
    const title = normalizeArabic(s.title || '')
    return title.includes(norm)
  })
}

// Get seed metadata for a service title
function getSeedForTitle(title: string) {
  const t = (title || '').trim()
  if (/جواز/.test(t)) return SERVICES_SEED.find((s) => s.code === 'PASSPORT')
  if (/بطاقة/.test(t)) return SERVICES_SEED.find((s) => s.code === 'ID-CARD')
  if (/رخصة/.test(t)) return SERVICES_SEED.find((s) => s.code === 'LICENSE')
  if (/سجل\s*تجاري|تجاري/.test(t)) return SERVICES_SEED.find((s) => s.code === 'BUSINESS')
  if (/مخالفات/.test(t)) return SERVICES_SEED.find((s) => s.code === 'TRAFFIC')
  if (/ضرائب|ضريبة/.test(t)) return SERVICES_SEED.find((s) => s.code === 'TAX')
  return undefined
}

// Parse docs from DB or seed
function parseDocs(rawDocs: unknown, seed?: { documents: readonly string[] }): string[] {
  let docs: string[] = []
  if (Array.isArray(rawDocs)) {
    docs = rawDocs.filter((d): d is string => typeof d === 'string')
  } else if (typeof rawDocs === 'string' && rawDocs.trim()) {
    if (rawDocs.trim().startsWith('[')) {
      try { const p = JSON.parse(rawDocs); if (Array.isArray(p)) docs = p } catch { /* ignore */ }
    } else {
      docs = rawDocs.split(/[,،\n]/).map((d) => d.trim()).filter(Boolean)
    }
  }
  if (docs.length === 0 && seed) {
    docs = [...seed.documents]
  }
  return docs
}

// ---- Tool: search_services ----
export async function tool_search_services(args: { query?: string }): Promise<ToolResult> {
  try {
    let query = supabase
      .from('services')
      .select('id, title, description, price, duration_days, is_active')
      .eq('is_active', true)
      .order('created_at', { ascending: true })

    if (args.query && args.query.trim()) {
      const escaped = args.query.trim().replace(/[%_\\]/g, '\\$&')
      query = query.ilike('title', `%${escaped}%`)
    }

    const { data, error } = await query
    if (error) {
      return { success: false, data: null, error_code: 'DB_ERROR', user_message: 'تعذر تحميل الخدمات', meta: {} }
    }

    const services = (data || []).map((s: { id: string; title: string; description: string | null; price: number | null; duration_days: number | null }) => ({
      id: s.id,
      title: s.title,
      price: s.price && s.price > 0 ? `${s.price} ريال` : 'يتم التأكيد من المكتب',
      duration: s.duration_days ? `${s.duration_days} أيام` : 'يتم التأكيد من المكتب',
    }))

    return { success: true, data: { services }, error_code: null, user_message: null, meta: { count: services.length } }
  } catch (e) {
    return { success: false, data: null, error_code: 'INTERNAL_ERROR', user_message: 'صار خطأ، حاول مرة ثانية', meta: {} }
  }
}

// ---- Tool: get_service_details ----
export async function tool_get_service_details(args: { service_keyword: string }): Promise<ToolResult> {
  try {
    const { data, error } = await supabase
      .from('services')
      .select('id, title, description, price, duration_days, required_docs, is_active')
      .eq('is_active', true)

    if (error) {
      return { success: false, data: null, error_code: 'DB_ERROR', user_message: 'تعذر تحميل الخدمة', meta: {} }
    }

    const service = findServiceByKeyword(args.service_keyword, (data || []) as Array<{ id: string; title: string; description: string | null; price: number | null; duration_days: number | null; required_docs: string | string[] | null; is_active: boolean }>)
    if (!service) {
      return { success: false, data: null, error_code: 'NOT_FOUND', user_message: 'ما لقيت هذه الخدمة', meta: {} }
    }

    const seed = getSeedForTitle(service.title)
    const docs = parseDocs(service.required_docs, seed)

    return {
      success: true,
      data: {
        id: service.id,
        title: service.title,
        description: service.description || null,
        price: service.price && service.price > 0 ? `${service.price} ريال` : 'يتم التأكيد من المكتب',
        duration: service.duration_days ? `${service.duration_days} أيام` : 'يتم التأكيد من المكتب',
        documents: docs,
        requestTypes: seed?.features || [],
      },
      error_code: null,
      user_message: null,
      meta: {},
    }
  } catch (e) {
    return { success: false, data: null, error_code: 'INTERNAL_ERROR', user_message: 'صار خطأ، حاول مرة ثانية', meta: {} }
  }
}

// ---- Tool: list_offices ----
export async function tool_list_offices(args: { city: string }): Promise<ToolResult> {
  try {
    const { data, error } = await supabase
      .from('offices')
      .select('id, name, city, address, phone')
      .eq('city', args.city)
      .order('name', { ascending: true })

    if (error) {
      return { success: false, data: null, error_code: 'DB_ERROR', user_message: 'تعذر تحميل المكاتب', meta: {} }
    }

    const offices = (data || []).map((o: { id: string; name: string; city: string; address: string | null; phone: string | null }) => ({
      id: o.id,
      name: o.name,
      city: o.city,
      address: o.address || 'يتم التأكيد من المكتب',
      phone: o.phone || 'يتم التأكيد من المكتب',
      hasRealPhone: !!(o.phone && !o.phone.startsWith('يتم التأكيد')),
    }))

    return { success: true, data: { offices }, error_code: null, user_message: null, meta: { count: offices.length } }
  } catch (e) {
    return { success: false, data: null, error_code: 'INTERNAL_ERROR', user_message: 'صار خطأ، حاول مرة ثانية', meta: {} }
  }
}

// ---- Tool: list_my_requests ----
export async function tool_list_my_requests(userId: string): Promise<ToolResult> {
  try {
    const { data, error } = await supabase
      .from('applications')
      .select('id, tracking_number, service_title, status, notes, created_at, updated_at')
      .eq('user_id', userId)
      .neq('status', 'draft')
      .order('created_at', { ascending: false })
      .limit(10)

    if (error) {
      return { success: false, data: null, error_code: 'DB_ERROR', user_message: 'تعذر تحميل طلباتك', meta: {} }
    }

    const requests = (data || []).map((r: { id: string; tracking_number: string; service_title: string | null; status: string; notes: string | null; created_at: string; updated_at: string | null }) => {
      let requestType = ''
      try {
        const n = JSON.parse(r.notes || '{}')
        requestType = n.requestType || ''
      } catch { /* ignore */ }
      return {
        id: r.id,
        trackingNumber: r.tracking_number,
        serviceName: r.service_title || 'خدمة',
        requestType,
        status: r.status,
        statusLabel: statusLabel(r.status),
        progress: statusPercent(r.status),
        createdAt: r.created_at,
        updatedAt: r.updated_at || r.created_at,
      }
    })

    return { success: true, data: { requests }, error_code: null, user_message: null, meta: { count: requests.length } }
  } catch (e) {
    return { success: false, data: null, error_code: 'INTERNAL_ERROR', user_message: 'صار خطأ، حاول مرة ثانية', meta: {} }
  }
}

// ---- Tool: get_request_details ----
export async function tool_get_request_details(userId: string, args: { tracking_number: string }): Promise<ToolResult> {
  try {
    const { data, error } = await supabase
      .from('applications')
      .select('id, tracking_number, service_title, status, notes, created_at, updated_at, user_id')
      .eq('tracking_number', args.tracking_number)
      .limit(1)

    if (error || !data || data.length === 0) {
      return { success: false, data: null, error_code: 'NOT_FOUND', user_message: 'ما لقيت طلب بهذا الرقم', meta: {} }
    }

    const row = data[0] as { id: string; tracking_number: string; service_title: string | null; status: string; notes: string | null; created_at: string; updated_at: string | null; user_id: string }

    // Verify ownership
    if (row.user_id !== userId) {
      return { success: false, data: null, error_code: 'FORBIDDEN', user_message: 'ما تقدر تشوف هذا الطلب', meta: {} }
    }

    let requestType = ''
    try {
      const n = JSON.parse(row.notes || '{}')
      requestType = n.requestType || ''
    } catch { /* ignore */ }

    return {
      success: true,
      data: {
        id: row.id,
        trackingNumber: row.tracking_number,
        serviceName: row.service_title || 'خدمة',
        requestType,
        status: row.status,
        statusLabel: statusLabel(row.status),
        progress: statusPercent(row.status),
        createdAt: row.created_at,
        updatedAt: row.updated_at || row.created_at,
      },
      error_code: null,
      user_message: null,
      meta: {},
    }
  } catch (e) {
    return { success: false, data: null, error_code: 'INTERNAL_ERROR', user_message: 'صار خطأ، حاول مرة ثانية', meta: {} }
  }
}

// ---- Tool: get_request_missing_documents ----
export async function tool_get_request_missing_documents(userId: string, args: { tracking_number?: string }): Promise<ToolResult> {
  try {
    let query = supabase
      .from('applications')
      .select('id, tracking_number, service_title, status, notes, service_id')
      .eq('user_id', userId)
      .neq('status', 'completed')
      .neq('status', 'rejected')
      .neq('status', 'cancelled')
      .neq('status', 'draft')
      .order('created_at', { ascending: false })

    if (args.tracking_number) {
      query = query.eq('tracking_number', args.tracking_number)
    }

    const { data: apps, error } = await query.limit(1)

    if (error || !apps || apps.length === 0) {
      return { success: false, data: null, error_code: 'NOT_FOUND', user_message: 'ما عندك طلبات نشطة حالياً', meta: {} }
    }

    const app = apps[0] as { id: string; tracking_number: string; service_title: string | null; status: string; notes: string | null; service_id: string }

    // Get documents for this application
    const { data: docs } = await supabase
      .from('application_documents')
      .select('id, file_name, file_url')
      .eq('application_id', app.id)

    const uploadedDocs = (docs || []).map((d: { id: string; file_name: string; file_url: string }) => d.file_name)

    // Get required docs from service
    const { data: svc } = await supabase
      .from('services')
      .select('title, required_docs')
      .eq('id', app.service_id)
      .limit(1)

    const seed = svc && svc.length > 0 ? getSeedForTitle((svc[0] as { title: string }).title) : undefined
    const requiredDocs = parseDocs(svc && svc.length > 0 ? (svc[0] as { required_docs: unknown }).required_docs : null, seed)

    return {
      success: true,
      data: {
        trackingNumber: app.tracking_number,
        serviceName: app.service_title || 'خدمة',
        status: app.status,
        statusLabel: statusLabel(app.status),
        requiredDocuments: requiredDocs,
        uploadedDocuments: uploadedDocs,
        missingDocuments: requiredDocs.filter((r) => !uploadedDocs.some((u) => u.includes(r.split(' ')[0]))),
      },
      error_code: null,
      user_message: null,
      meta: {},
    }
  } catch (e) {
    return { success: false, data: null, error_code: 'INTERNAL_ERROR', user_message: 'صار خطأ، حاول مرة ثانية', meta: {} }
  }
}

// ---- Tool: get_notifications ----
export async function tool_get_notifications(userId: string): Promise<ToolResult> {
  try {
    const { data, error } = await supabase
      .from('notifications')
      .select('id, title, message, is_read, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(5)

    if (error) {
      return { success: false, data: null, error_code: 'DB_ERROR', user_message: 'تعذر تحميل الإشعارات', meta: {} }
    }

    const notifications = (data || []).map((n: { id: string; title: string; message: string; is_read: boolean; created_at: string }) => ({
      id: n.id,
      title: n.title,
      message: n.message,
      read: n.is_read,
      createdAt: n.created_at,
    }))

    return { success: true, data: { notifications }, error_code: null, user_message: null, meta: { count: notifications.length } }
  } catch (e) {
    return { success: false, data: null, error_code: 'INTERNAL_ERROR', user_message: 'صار خطأ، حاول مرة ثانية', meta: {} }
  }
}

// ---- Tool dispatcher ----
export async function executeTool(
  toolName: string,
  args: Record<string, unknown>,
  userId: string | null,
): Promise<ToolResult> {
  try {
    switch (toolName) {
      case 'search_services':
        return await tool_search_services(args as { query?: string })
      case 'get_service_details':
        return await tool_get_service_details(args as { service_keyword: string })
      case 'list_offices':
        return await tool_list_offices(args as { city: string })
      case 'list_my_requests':
        if (!userId) return { success: false, data: null, error_code: 'AUTH_REQUIRED', user_message: 'سجل دخول أولاً', meta: {} }
        return await tool_list_my_requests(userId)
      case 'get_request_details':
        if (!userId) return { success: false, data: null, error_code: 'AUTH_REQUIRED', user_message: 'سجل دخول أولاً', meta: {} }
        return await tool_get_request_details(userId, args as { tracking_number: string })
      case 'get_request_missing_documents':
        if (!userId) return { success: false, data: null, error_code: 'AUTH_REQUIRED', user_message: 'سجل دخول أولاً', meta: {} }
        return await tool_get_request_missing_documents(userId, args as { tracking_number?: string })
      case 'get_notifications':
        if (!userId) return { success: false, data: null, error_code: 'AUTH_REQUIRED', user_message: 'سجل دخول أولاً', meta: {} }
        return await tool_get_notifications(userId)
      default:
        return { success: false, data: null, error_code: 'UNSUPPORTED_TOOL', user_message: 'هذه الميزة غير مدعومة', meta: {} }
    }
  } catch (e) {
    return { success: false, data: null, error_code: 'INTERNAL_ERROR', user_message: 'صار خطأ، حاول مرة ثانية', meta: {} }
  }
}
