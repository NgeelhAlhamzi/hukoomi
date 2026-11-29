import { supabase } from './supabase'
import { statusLabel, statusPercent } from './status'
import { SERVICES_SEED } from './constants'

// =====================================================================
// Hukoomi — rules-based assistant (no external AI API).
// All replies are composed from database data only. Nothing is invented.
// Unknown questions get: "هذه المعلومة يتم التأكيد من المكتب".
// =====================================================================

export type HukoomiAction =
  | { type: 'view_requests' }
  | { type: 'login' }
  | { type: 'register' }
  | { type: 'traffic_service' }
  | { type: 'pay', trackingNumber?: string }

export type HukoomiReply = {
  reply: string
  actions: HukoomiAction[]
  state: Record<string, unknown>
  trackingNumber?: string
}

// ---- Text normalization (Arabic) ----
export function normalizeArabic(input: string): string {
  if (!input) return ''
  let s = input
  // Remove diacritics
  s = s.replace(/[\u064B-\u065F\u0670]/g, '')
  // Normalize alef variants
  s = s.replace(/[إأآ]/g, 'ا')
  // Normalize ى to ي
  s = s.replace(/ى/g, 'ي')
  // Normalize ة to ه
  s = s.replace(/ة/g, 'ه')
  // Remove tatweel
  s = s.replace(/\u0640/g, '')
  return s.toLowerCase().trim()
}

// Synonym map: maps normalized variants to canonical keywords
const SYNONYMS: Record<string, string> = {
  'اشتي': 'ابي',
  'ابغى': 'ابي',
  'اريد': 'ابي',
  'اريد': 'ابي',
  'او': 'ابي',
  'بغي': 'ابي',
  'اقطع': 'استخرج',
  'اطلع': 'استخرج',
  'اسوي': 'استخرج',
  'وين': 'وين',
  'كم': 'كم',
  'سعر': 'سعر',
  'رسوم': 'سعر',
  'بكام': 'سعر',
  'اسرع': 'اسرع',
  'ارخص': 'ارخص',
  'اونلاين': 'اونلاين',
  'حضور': 'حضور',
  'لازم': 'لازم',
  'ينفع': 'ينفع',
  'اقدر': 'اقدر',
  'اش': 'ايش',
  'ايش': 'ايش',
  'ماذا': 'ايش',
  'وش': 'ايش',
}

function canonicalize(text: string): string {
  const norm = normalizeArabic(text)
  let result = norm
  for (const [variant, canonical] of Object.entries(SYNONYMS)) {
    result = result.replace(new RegExp(`\\b${variant}\\b`, 'g'), canonical)
  }
  return result
}

// ---- Intent detection ----
type Intent =
  | 'greeting'
  | 'thanks'
  | 'list_services'
  | 'price'
  | 'requirements'
  | 'duration'
  | 'office_location'
  | 'online_or_office'
  | 'fastest'
  | 'cheapest'
  | 'travel_need'
  | 'age_question'
  | 'help_start'
  | 'renew_passport'
  | 'new_passport'
  | 'renew_idcard'
  | 'track_request'
  | 'when_ready'
  | 'check_docs'
  | 'family'
  | 'violation'
  | 'cancel_request'
  | 'my_requests_count'
  | 'account'
  | 'login_required_personal'
  | 'unknown'

const SERVICE_KEYWORDS: Record<string, string[]> = {
  passport: ['جواز', 'جوازات', 'سفر', 'سافر', 'سفر'],
  idcard: ['بطاقه', 'بطاقات', 'احوال', 'هويه'],
  license: ['رخصه', 'رخص', 'قياده', 'سوق', 'ساوق'],
  traffic: ['مخالفه', 'مخالفات', 'مرور', 'سير'],
  business: ['سجل', 'تجاري', 'محل', 'شركه'],
  tax: ['ضرايب', 'ضرائب', 'ضريبه', 'ضريبه'],
}

function detectService(text: string): string | null {
  for (const [code, keywords] of Object.entries(SERVICE_KEYWORDS)) {
    for (const kw of keywords) {
      if (text.includes(kw)) return code
    }
  }
  return null
}

function detectIntent(message: string, state: Record<string, unknown>): Intent {
  const m = canonicalize(message)

  // State-driven intents (conversation flow)
  if (state.awaitingReady) {
    if (/(نعم|اي|تمام|جاهز|جهزتها|حاضر|أي)/.test(m)) return 'new_passport' // will reuse flow
    if (/(لا|مش|مو|ما)/.test(m)) return 'unknown'
  }
  if (state.awaitingType) {
    if (/جديد/.test(m)) return 'new_passport'
    if (/تجديد/.test(m)) return 'new_passport'
    if (/فاقد|بدل\s*فاقد/.test(m)) return 'new_passport'
  }

  // Greetings
  if (/^(هلا|مرحبا|السلام|اهلا|أهلا|هاي|hi|hello|السلام\s*عليكم)/.test(m.trim())) return 'greeting'
  if (/(شكرا|شكراً|مشكور|thanks|thank\s*you|يعطيك\s*العافيه)/.test(m)) return 'thanks'

  // Personal questions (require login)
  if (/وين\s*وصل|وين\s*طلبي|معاملتي|طلبي/.test(m)) return 'track_request'
  if (/متى\s*يخلص|متى\s*جاهز|متى\s*يكتمل/.test(m)) return 'when_ready'
  if (/شيك\s*علي\s*(اوراقي|جوازي|بطاقتي|رخصتي)|شيك\s*علي\s*اوراق|شيك\s*على\s*(اوراقي|جوازي|بطاقتي|رخصتي)/.test(m)) return 'check_docs'
  if (/جدد\s*جوازي|جدديد\s*جوازي/.test(m)) return 'renew_passport'
  if (/جدد\s*بطاقتي|جدديد\s*بطاقتي/.test(m)) return 'renew_idcard'
  if (/عائلتي|عيالي|اهلي/.test(m)) return 'family'
  if (/عندي\s*مخالفه|عندي\s*مخالفات|عندي\s*غرامه/.test(m)) return 'violation'
  if (/الغي\s*طلبي|الغاء\s*الطلب/.test(m)) return 'cancel_request'
  if (/كم\s*عندي\s*طلبات|طلباتي/.test(m) && !/وين/.test(m)) return 'my_requests_count'
  if (/حسابي|بياناتي/.test(m)) return 'account'
  if (/(ابي|استخرج|اقطع|اسوي|اطلع).*(جواز|جوازات)/.test(m)) return 'new_passport'

  // General questions (no login required)
  if (/(اش|ايش|وش|ماذا)\s*(خدماتكم|خدماتكم|تقدمون|عندكم)/.test(m)) return 'list_services'
  if (/خدماتكم|ايش\s*تقدمون/.test(m)) return 'list_services'
  if (/كم\s*سعر|كم\s*رسوم|بكام|سعر|رسوم/.test(m)) return 'price'
  if (/(اش|ايش|وش).*(متطلبات|مطلوب|اوراق|وثايق|وثائق|احتاج)/.test(m)) return 'requirements'
  if (/(ابي|استخرج|اقطع).*(جواز|بطاقه|رخصه|سجل|ضرايب)/.test(m)) return 'requirements'
  if (/متطلبات|مطلوب|اوراق|وثايق/.test(m)) return 'requirements'
  if (/كم\s*مدة|كم\s*يوم|مدة|يوم/.test(m)) return 'duration'
  if (/وين\s*مكتب|عنوان\s*مكتب|مكان\s*مكتب/.test(m)) return 'office_location'
  if (/اونلاين|حضور|لازم\s*احضر|اقدر\s*اخلص\s*اونلاين/.test(m)) return 'online_or_office'
  if (/اسرع|اسرع\s*خدمه|اش\s*اسرع/.test(m)) return 'fastest'
  if (/ارخص|ارخص\s*خدمه|اش\s*ارخص/.test(m)) return 'cheapest'
  if (/(ابي|اشتي|ابغى)\s*اسافر|اسافر\s*وش\s*احتاج|اسافر\s*ايش\s*اعد/.test(m)) return 'travel_need'
  if (/سائق|سوق|عمري|عمر|سن|يقدر\s*يسوق/.test(m)) return 'age_question'
  if (/(ابي|اشتي)\s*مساعده|ما\s*اعرف|من\s*وين\s*ابدا|ابدا\s*وش/.test(m)) return 'help_start'

  return 'unknown'
}

// ---- DB helpers ----
async function fetchServices() {
  const { data, error } = await supabase
    .from('services')
    .select('id, title, description, price, duration_days, required_docs, is_active')
    .eq('is_active', true)
    .order('created_at', { ascending: true })
  if (error || !data) return []
  return data as Array<{
    id: string
    title: string
    description: string | null
    price: number | null
    duration_days: number | null
    required_docs: string | string[] | null
    is_active: boolean
  }>
}

async function fetchServiceByKeyword(keyword: string) {
  const services = await fetchServices()
  const found = services.find((s) => s.title.includes(keyword)) || null
  if (!found) return null
  // Enrich with seed docs if DB required_docs is empty
  const seed = SERVICES_SEED.find((s) => {
    if (keyword === 'جواز') return s.code === 'PASSPORT'
    if (keyword === 'بطاقة') return s.code === 'ID-CARD'
    if (keyword === 'رخصة') return s.code === 'LICENSE'
    if (keyword === 'مخالفات') return s.code === 'TRAFFIC'
    if (keyword === 'تجاري') return s.code === 'BUSINESS'
    if (keyword === 'ضرائب') return s.code === 'TAX'
    return false
  })
  let docs: string[] = []
  const rawDocs = found.required_docs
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
    docs = seed.documents
  }
  return { ...found, _docs: docs, _seed: seed }
}

async function fetchOffice(serviceKeyword: string, city: string) {
  const { data, error } = await supabase
    .from('offices')
    .select('id, name, city, address, phone')
    .ilike('name', `%${serviceKeyword}%`)
    .eq('city', city)
    .limit(1)
  if (error || !data || data.length === 0) {
    // Fallback: any office with the keyword in any city
    const { data: anyOffice } = await supabase
      .from('offices')
      .select('id, name, city, address, phone')
      .ilike('name', `%${serviceKeyword}%`)
      .limit(1)
    return anyOffice && anyOffice[0] ? anyOffice[0] : null
  }
  return data[0]
}

async function fetchLatestApplication(userId: string) {
  const { data, error } = await supabase
    .from('applications')
    .select('id, tracking_number, status, service_title, created_at, notes, service_id')
    .eq('user_id', userId)
    .neq('status', 'draft')
    .order('created_at', { ascending: false })
    .limit(1)
  if (error || !data || data.length === 0) return null
  return data[0] as {
    id: string
    tracking_number: string
    status: string
    service_title: string | null
    created_at: string
    notes: string | null
    service_id: string
  }
}

async function fetchApplications(userId: string) {
  const { data, error } = await supabase
    .from('applications')
    .select('id, tracking_number, status, service_title, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error || !data) return []
  return data
}

async function fetchServiceDuration(serviceId: string): Promise<number | null> {
  const { data } = await supabase
    .from('services')
    .select('duration_days')
    .eq('id', serviceId)
    .limit(1)
  if (!data || data.length === 0) return null
  return (data[0] as { duration_days: number | null }).duration_days
}

async function fetchFamily(userId: string): Promise<string> {
  try {
    const { data } = await supabase
      .from('settings')
      .select('value')
      .eq('key', `family:${userId}`)
      .limit(1)
    if (!data || data.length === 0) return 'ما عندك أفراد عائلة مضافين. اضغط على عائلتي في حسابي وأضفهم.'
    const family = JSON.parse(data[0].value as string) as Array<{ name: string; id_number?: string }>
    if (!Array.isArray(family) || family.length === 0) return 'ما عندك أفراد عائلة مضافين.'
    const names = family.map((f) => f.name).join('، ')
    return `أفراد عائلتك: ${names}.`
  } catch {
    return 'ما قد أقرأ بيانات عائلتك. حاول مرة ثانية.'
  }
}

// ---- Main entry ----
export async function handleHukoomiMessage(
  message: string,
  stateIn: Record<string, unknown>,
  user: { id: string; name: string; role: string; city?: string } | null,
): Promise<HukoomiReply> {
  const state = { ...stateIn }
  const intent = detectIntent(message, state)
  const m = canonicalize(message)

  // ---- Greeting ----
  if (intent === 'greeting') {
    const firstName = user?.name?.split(/\s+/)[0] || ''
    return {
      reply: `هلا${firstName ? ' يا ' + firstName : ''}، اش تبي تنجز اليوم؟ تقدر تسألني عن الخدمات، الأسعار، المتطلبات، أو المكاتب.`,
      actions: [],
      state: {},
    }
  }
  if (intent === 'thanks') {
    const firstName = user?.name?.split(/\s+/)[0] || ''
    return {
      reply: `العفو${firstName ? ' يا ' + firstName : ''}، أي خدمة أنا جاهز.`,
      actions: [],
      state: {},
    }
  }

  // ---- List services ----
  if (intent === 'list_services') {
    const services = await fetchServices()
    if (services.length === 0) {
      return { reply: 'الخدمات متاحة حالياً يتم التأكيد من المكتب.', actions: [], state: {} }
    }
    const list = services.map((s) => {
      const duration = s.duration_days ? `${s.duration_days} أيام` : 'يتم التأكيد من المكتب'
      return `• ${s.title} — المدة: ${duration}`
    }).join('\n')
    return {
      reply: `خدماتنا:\n${list}\n\nتقدر تسألني عن سعر أو متطلبات أي خدمة.`,
      actions: [],
      state: {},
    }
  }

  // ---- Price ----
  if (intent === 'price') {
    const svc = detectService(m)
    if (!svc) {
      return { reply: 'كم سعر أي خدمة؟ جواز، بطاقة، رخصة، سجل تجاري، ضرائب؟', actions: [], state: {} }
    }
    const keyword = svc === 'passport' ? 'جواز'
      : svc === 'idcard' ? 'بطاقة'
      : svc === 'license' ? 'رخصة'
      : svc === 'traffic' ? 'مخالفات'
      : svc === 'business' ? 'تجاري'
      : 'ضرائب'
    const service = await fetchServiceByKeyword(keyword)
    if (!service) {
      return { reply: 'هذه المعلومة يتم التأكيد من المكتب.', actions: [], state: {} }
    }
    if (service.price && service.price > 0) {
      return { reply: `سعر ${service.title}: ${service.price} ريال.`, actions: [], state: {} }
    }
    return { reply: `سعر ${service.title}: يتم التأكيد من المكتب.`, actions: [], state: {} }
  }

  // ---- Requirements ----
  if (intent === 'requirements') {
    const svc = detectService(m)
    if (!svc) {
      return { reply: 'متطلبات أي خدمة تبي تعرفها؟ جواز، بطاقة، رخصة، سجل تجاري، ضرائب؟', actions: [], state: {} }
    }
    const keyword = svc === 'passport' ? 'جواز'
      : svc === 'idcard' ? 'بطاقة'
      : svc === 'license' ? 'رخصة'
      : svc === 'traffic' ? 'مخالفات'
      : svc === 'business' ? 'تجاري'
      : 'ضرائب'
    const service = await fetchServiceByKeyword(keyword)
    if (!service) {
      return { reply: 'هذه المعلومة يتم التأكيد من المكتب.', actions: [], state: {} }
    }
    const docs = service._docs || []
    if (docs.length === 0) {
      return { reply: `متطلبات ${service.title}: يتم التأكيد من المكتب.`, actions: [], state: {} }
    }
    return {
      reply: `متطلبات ${service.title}:\n${docs.map((d) => `• ${d}`).join('\n')}`,
      actions: [],
      state: {},
    }
  }

  // ---- Duration ----
  if (intent === 'duration') {
    const svc = detectService(m)
    if (!svc) {
      return { reply: 'مدة أي خدمة تبي تعرفها؟', actions: [], state: {} }
    }
    const keyword = svc === 'passport' ? 'جواز'
      : svc === 'idcard' ? 'بطاقة'
      : svc === 'license' ? 'رخصة'
      : svc === 'traffic' ? 'مخالفات'
      : svc === 'business' ? 'تجاري'
      : 'ضرائب'
    const service = await fetchServiceByKeyword(keyword)
    if (!service || !service.duration_days) {
      return { reply: 'هذه المعلومة يتم التأكيد من المكتب.', actions: [], state: {} }
    }
    return { reply: `مدة ${service.title}: ${service.duration_days} أيام.`, actions: [], state: {} }
  }

  // ---- Office location ----
  if (intent === 'office_location') {
    const svc = detectService(m)
    const serviceKeyword = svc === 'passport' ? 'جواز'
      : svc === 'idcard' ? 'أحوال'
      : (svc === 'license' || svc === 'traffic') ? 'مرور'
      : svc === 'business' ? 'تجاري'
      : 'ضرائب'
    const city = user?.city || 'المكلا'
    const office = await fetchOffice(serviceKeyword, city)
    if (!office || !office.address || office.address === 'يتم التأكيد من المكتب') {
      return { reply: `عنوان المكتب يتم التأكيد من المكتب.`, actions: [], state: {} }
    }
    let reply = `${office.name} — ${office.address}`
    if (office.phone && office.phone !== 'يتم التأكيد من المكتب') reply += ` — هاتف: ${office.phone}`
    return { reply, actions: [], state: {} }
  }

  // ---- Online or office ----
  if (intent === 'online_or_office') {
    const svc = detectService(m)
    if (!svc) {
      return { reply: 'تقدر تسأل عن خدمة محددة: جواز، بطاقة، رخصة، مخالفات، سجل تجاري، ضرائب.', actions: [], state: {} }
    }
    const onlineServices = ['مخالفات', 'ضرائب']
    const services = await fetchServices()
    const found = services.find((s) => {
      const k = svc === 'passport' ? 'جواز'
        : svc === 'idcard' ? 'بطاقة'
        : svc === 'license' ? 'رخصة'
        : svc === 'traffic' ? 'مخالفات'
        : svc === 'business' ? 'تجاري'
        : 'ضرائب'
      return s.title.includes(k)
    })
    if (!found) return { reply: 'هذه المعلومة يتم التأكيد من المكتب.', actions: [], state: {} }
    const isOnline = onlineServices.some((k) => found.title.includes(k))
    if (isOnline) {
      return { reply: `${found.title} تقدر تخليصها أونلاين بالكامل.`, actions: [], state: {} }
    }
    return { reply: `${found.title} تحتاج حضور مرة واحدة للمكتب.`, actions: [], state: {} }
  }

  // ---- Fastest ----
  if (intent === 'fastest') {
    const services = await fetchServices()
    const sorted = [...services].sort((a, b) => (a.duration_days || 999) - (b.duration_days || 999))
    const fastest = sorted[0]
    if (!fastest || !fastest.duration_days) {
      return { reply: 'هذه المعلومة يتم التأكيد من المكتب.', actions: [], state: {} }
    }
    return { reply: `أسرع خدمة هي ${fastest.title} — مدتها ${fastest.duration_days} يوم.`, actions: [], state: {} }
  }

  // ---- Cheapest ----
  if (intent === 'cheapest') {
    const services = await fetchServices()
    const withPrice = services.filter((s) => s.price && s.price > 0)
    if (withPrice.length === 0) {
      return { reply: 'الأسعار يتم التأكيد من المكتب.', actions: [], state: {} }
    }
    const sorted = [...withPrice].sort((a, b) => (a.price || 0) - (b.price || 0))
    const cheapest = sorted[0]
    return { reply: `أرخص خدمة هي ${cheapest.title} — ${cheapest.price} ريال.`, actions: [], state: {} }
  }

  // ---- Travel need (wants to travel → passport) ----
  if (intent === 'travel_need') {
    const service = await fetchServiceByKeyword('جواز')
    if (!service) return { reply: 'هذه المعلومة يتم التأكيد من المكتب.', actions: [], state: {} }
    const docs = service._docs || []
    return {
      reply: `عشان تسافر تحتاج جواز سفر. المتطلبات:\n${docs.length > 0 ? docs.map((d) => `• ${d}`).join('\n') : 'يتم التأكيد من المكتب'}`,
      actions: [],
      state: {},
    }
  }

  // ---- Age question (e.g., "my son is 17, can he drive?") ----
  if (intent === 'age_question') {
    const service = await fetchServiceByKeyword('رخصة')
    if (!service) return { reply: 'هذه المعلومة يتم التأكيد من المكتب.', actions: [], state: {} }
    const docs = service._docs || []
    const ageText = docs.find((d) => /سن|عمر|17|18|19|دراجه|خصوصي|نقل/.test(d))
    if (ageText) {
      return { reply: `حسب قاعدة البيانات: ${ageText}.`, actions: [], state: {} }
    }
    return { reply: 'هذه المعلومة يتم التأكيد من المكتب.', actions: [], state: {} }
  }

  // ---- Help start ----
  if (intent === 'help_start') {
    return {
      reply: 'تبغى تسافر؟ ولا تطلع بطاقة؟ ولا رخصة؟ ولا تفتح محل؟',
      actions: [],
      state: {},
    }
  }

  // ---- Personal questions (require login) ----
  if (!user) {
    // Guest asking a personal question
    if (['track_request', 'when_ready', 'check_docs', 'renew_passport', 'renew_idcard', 'family', 'violation', 'cancel_request', 'my_requests_count', 'account', 'new_passport'].includes(intent)) {
      return {
        reply: 'سجل دخول أولاً، وبعدها أنا أتابع لك كل شي.',
        actions: [{ type: 'login' }, { type: 'register' }],
        state: {},
      }
    }
  }

  // ---- Renew/new passport flow (logged in) ----
  if (intent === 'new_passport' || intent === 'renew_passport' || intent === 'renew_idcard') {
    if (!user) {
      return {
        reply: 'سجل دخول أولاً، وبعدها أنا أتابع لك كل شي.',
        actions: [{ type: 'login' }, { type: 'register' }],
        state: {},
      }
    }
    const isPassport = intent === 'new_passport' || intent === 'renew_passport'
    const serviceKeyword = isPassport ? 'جواز' : 'بطاقة'
    const service = await fetchServiceByKeyword(serviceKeyword)
    if (!service) {
      return { reply: 'هذه المعلومة يتم التأكيد من المكتب.', actions: [], state: {} }
    }
    // Check if there's an open request for this service
    const apps = await fetchApplications(user.id)
    const openApp = apps.find((a) =>
      (a.service_title || '').includes(serviceKeyword) &&
      !['completed', 'rejected', 'cancelled'].includes(a.status)
    )
    if (openApp) {
      return {
        reply: `عندك طلب ${service.title} مفتوح بالفعل، رقمه ${openApp.tracking_number}. تقدر تشوفه في طلباتي.`,
        actions: [{ type: 'view_requests' }],
        state: {},
        trackingNumber: openApp.tracking_number,
      }
    }
    // State flow
    if (!state.awaitingReady && !state.awaitingType) {
      const docs = service._docs || []
      const docsText = docs.length > 0 ? docs.map((d) => `• ${d}`).join('\n') : 'يتم التأكيد من المكتب'
      return {
        reply: `تمام، تحتاج:\n${docsText}\n\nجهزتها؟`,
        actions: [],
        state: { awaitingReady: true, serviceId: service.id, serviceTitle: service.title },
      }
    }
    if (state.awaitingReady && !state.awaitingType) {
      // User said yes — ask for type
      return {
        reply: 'نوع الطلب جديد ولا تجديد؟',
        actions: [],
        state: { ...state, awaitingReady: false, awaitingType: true },
      }
    }
    if (state.awaitingType) {
      // Determine request type from message
      let requestType = 'جديد'
      if (/تجديد/.test(m)) requestType = 'تجديد'
      else if (/فاقد|بدل\s*فاقد/.test(m)) requestType = 'بدل فاقد'
      // Create the application
      const { generateTrackingNumber } = await import('./tracking')
      const { notifyUser, auditLog } = await import('./app-actions')
      const tracking = await generateTrackingNumber()
      if (!tracking) {
        return { reply: 'تعذر إنشاء الطلب حالياً، حاول مرة ثانية.', actions: [], state: {} }
      }
      const { data: newApp, error: insertErr } = await supabase
        .from('applications')
        .insert({
          tracking_number: tracking,
          user_id: user.id,
          service_id: state.serviceId as string,
          service_title: state.serviceTitle as string,
          applicant_name: user.name,
          phone: '',
          status: 'pending_review',
          notes: `نوع الطلب: ${requestType}`,
        })
        .select('id, tracking_number')
        .single()
      if (insertErr || !newApp) {
        return { reply: 'تعذر إنشاء الطلب حالياً، حاول مرة ثانية.', actions: [], state: {} }
      }
      // Insert history
      try {
        await supabase.from('application_status_history').insert({
          application_id: newApp.id,
          status: 'pending_review',
          note: 'تم إنشاء الطلب عبر حكومي',
        })
      } catch { /* ignore */ }
      await notifyUser(user.id, 'تم استلام طلبك', `طلب ${state.serviceTitle} برقم ${tracking} قيد المراجعة.`)
      await auditLog(user.id, 'request_create_via_hukoomi', `طلب ${tracking} (${state.serviceTitle})`)
      return {
        reply: `تمام، عبّيت لك الاستمارة، راجعها في طلباتي، ورقم طلبك ${tracking}`,
        actions: [{ type: 'view_requests' }],
        state: {},
        trackingNumber: tracking,
      }
    }
  }

  // ---- Track request ----
  if (intent === 'track_request') {
    if (!user) {
      return {
        reply: 'سجل دخول أولاً، وبعدها أنا أتابع لك كل شي.',
        actions: [{ type: 'login' }, { type: 'register' }],
        state: {},
      }
    }
    const latest = await fetchLatestApplication(user.id)
    if (!latest) {
      return { reply: 'ما عندك طلبات حالياً.', actions: [], state: {} }
    }
    const pct = statusPercent(latest.status)
    const label = statusLabel(latest.status)
    let reply = `طلب ${latest.service_title || 'الخدمة'} وصل ${pct}%، ${label}.`
    if (latest.status === 'accepted') {
      const office = await fetchOffice('جواز', user.city || 'المكلا')
      if (office && office.address && office.address !== 'يتم التأكيد من المكتب') {
        reply += ` باقي عليك تروح للبصمة في ${office.address}.`
      } else {
        reply += ' باقي عليك تروح للبصمة، العنوان يتم التأكيد من المكتب.'
      }
    }
    if (latest.status === 'rejected' && latest.notes) {
      reply += ` السبب: ${latest.notes}`
    }
    return { reply, actions: [{ type: 'view_requests' }], state: {} }
  }

  // ---- When ready ----
  if (intent === 'when_ready') {
    if (!user) {
      return {
        reply: 'سجل دخول أولاً، وبعدها أنا أتابع لك كل شي.',
        actions: [{ type: 'login' }, { type: 'register' }],
        state: {},
      }
    }
    const latest = await fetchLatestApplication(user.id)
    if (!latest) {
      return { reply: 'ما عندك طلبات حالياً.', actions: [], state: {} }
    }
    const duration = await fetchServiceDuration(latest.service_id)
    if (!duration) {
      return { reply: 'المدة يتم التأكيد من المكتب.', actions: [], state: {} }
    }
    const created = new Date(latest.created_at)
    const ready = new Date(created.getTime() + duration * 24 * 60 * 60 * 1000)
    const readyStr = ready.toLocaleDateString('ar', { year: 'numeric', month: 'long', day: 'numeric' })
    return { reply: `طلب ${latest.service_title} يتوقع يخلص تقريباً ${readyStr}.`, actions: [], state: {} }
  }

  // ---- Family ----
  if (intent === 'family') {
    if (!user) {
      return {
        reply: 'سجل دخول أولاً، وبعدها أنا أتابع لك كل شي.',
        actions: [{ type: 'login' }, { type: 'register' }],
        state: {},
      }
    }
    const reply = await fetchFamily(user.id)
    return { reply, actions: [], state: {} }
  }

  // ---- Violation ----
  if (intent === 'violation') {
    if (!user) {
      return {
        reply: 'سجل دخول أولاً، وبعدها أنا أتابع لك كل شي.',
        actions: [{ type: 'login' }, { type: 'register' }],
        state: {},
      }
    }
    // Check state — if we asked for plate number
    if (state.awaitingPlate) {
      const plateMatch = message.match(/[\u0600-\u06FF0-9A-Za-z]+/g)
      const plate = plateMatch ? plateMatch.join('') : ''
      if (!plate) {
        return { reply: 'ارسل رقم اللوحة.', actions: [], state: { awaitingPlate: true } }
      }
      return {
        reply: 'مخالفاتك تظهر في خدمة مخالفات مرور، اضغط هنا.',
        actions: [{ type: 'traffic_service' }],
        state: {},
      }
    }
    return { reply: 'ارسل رقم اللوحة.', actions: [], state: { awaitingPlate: true } }
  }

  // ---- Cancel request ----
  if (intent === 'cancel_request') {
    if (!user) {
      return {
        reply: 'سجل دخول أولاً، وبعدها أنا أتابع لك كل شي.',
        actions: [{ type: 'login' }, { type: 'register' }],
        state: {},
      }
    }
    const latest = await fetchLatestApplication(user.id)
    if (!latest) {
      return { reply: 'ما عندك طلبات حالياً.', actions: [], state: {} }
    }
    if (['accepted', 'fingerprint_done', 'ready_for_pickup', 'completed'].includes(latest.status)) {
      return { reply: `ما تقدر تلغي الطلب ${latest.tracking_number} لأنه وصل مرحلة متقدمة. تواصل مع الإدارة.`, actions: [], state: {} }
    }
    // Cancel via changeStatus
    const { changeStatus } = await import('./app-actions')
    const result = await changeStatus(latest.id, 'cancelled', 'إلغاء عبر حكومي', user.id)
    if (result.ok) {
      return { reply: `تم إلغاء الطلب ${latest.tracking_number}.`, actions: [{ type: 'view_requests' }], state: {} }
    }
    return { reply: `ما قدرت ألغي الطلب: ${result.error}`, actions: [], state: {} }
  }

  // ---- My requests count ----
  if (intent === 'my_requests_count') {
    if (!user) {
      return {
        reply: 'سجل دخول أولاً، وبعدها أنا أتابع لك كل شي.',
        actions: [{ type: 'login' }, { type: 'register' }],
        state: {},
      }
    }
    const apps = await fetchApplications(user.id)
    return { reply: `عندك ${apps.length} طلب.`, actions: [{ type: 'view_requests' }], state: {} }
  }

  // ---- Account ----
  if (intent === 'account') {
    if (!user) {
      return {
        reply: 'سجل دخول أولاً، وبعدها أنا أتابع لك كل شي.',
        actions: [{ type: 'login' }, { type: 'register' }],
        state: {},
      }
    }
    return {
      reply: `بياناتك:\nالاسم: ${user.name}\nالدور: ${user.role}\nتقدر تعدلها في حسابي.`,
      actions: [],
      state: {},
    }
  }

  // ---- Unknown ----
  return {
    reply: 'هذه المعلومة يتم التأكيد من المكتب. تقدر تسألني عن: الخدمات، الأسعار، المتطلبات، المدة، المكاتب. أو استخدم الأزرار الجاهزة.',
    actions: [],
    state: {},
  }
}
