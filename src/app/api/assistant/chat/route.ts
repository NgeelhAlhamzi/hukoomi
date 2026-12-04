import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'
export const maxDuration = 30

type Msg = { role: 'assistant' | 'user'; content: string }

// Notes JSON shape stored in applications.notes (production Supabase)
type AppNotes = {
  city?: string
  progress?: number
  currentStep?: string
  formData?: Record<string, unknown>
  paymentMethod?: string | null
  receiptUrl?: string | null
  paymentConfirmed?: boolean
  rejectReason?: string | null
  isDraft?: boolean
  requestType?: string | null
  serviceCode?: string
  messages?: { id: string; message: string; fromAdmin: boolean; createdAt: string }[]
}

function parseNotes(raw: unknown): AppNotes {
  if (typeof raw === 'string') {
    if (!raw) return {}
    try { return JSON.parse(raw) as AppNotes } catch { return {} }
  }
  if (raw && typeof raw === 'object') return raw as AppNotes
  return {}
}

function progressFromStatus(status: string): number {
  switch (status) {
    case 'draft': return 5
    case 'pending': return 10
    case 'reviewing': return 25
    case 'pending_payment_confirm': return 40
    case 'pending_fingerprint': return 60
    case 'ready_for_pickup': return 85
    case 'completed': return 100
    case 'rejected': return 0
    default: return 0
  }
}

// Service requirements (Golden Rule 2) - the agent memorizes all of these
const SERVICE_REQUIREMENTS: Record<string, { docs: string; duration: string; note: string }> = {
  PASSPORT: {
    docs: 'بطاقتك الشخصية، جوازك القديم، صورتين 4x6 خلفية بيضاء، سند الضرائب',
    duration: '4 أيام',
    note: 'يحتاج حضور مرة واحدة للبصمة',
  },
  'ID-CARD': {
    docs: 'شهادة ميلاد، بطاقة الأب لمن بلغ 16 سنة، تعريف من اللجان المجتمعية، شهادة فصيلة الدم، الشهادات المدرسية',
    duration: '1 يوم',
    note: 'أونلاين بالكامل',
  },
  LICENSE: {
    docs: 'البطاقة الشخصية، الرخصة القديمة، فحص نظر، صورتين',
    duration: '2 يوم',
    note: 'حضور مرة واحدة',
  },
  BUSINESS: {
    docs: 'البطاقة الشخصية، عقد إيجار المحل، صورة المحل، سند الضرائب',
    duration: '5 أيام',
    note: 'حضور مرة واحدة',
  },
  TRAFFIC: {
    docs: 'رقم اللوحة فقط',
    duration: 'فوري',
    note: 'أونلاين بالكامل',
  },
  TAX: {
    docs: 'البطاقة الشخصية، السجل التجاري، رقم الملف الضريبي',
    duration: 'فوري',
    note: 'أونلاين بالكامل',
  },
}

// Service code → keyword used to match the office name in Supabase (offices table
// has NO service_code column in production; we match by Arabic keyword in name).
const SERVICE_OFFICE_KEYWORD: Record<string, string> = {
  PASSPORT: 'جواز',
  'ID-CARD': 'أحوال',
  LICENSE: 'مرور',
  BUSINESS: 'تجاري',
  TRAFFIC: 'مرور',
  TAX: 'تجاري',
}

// Detect which service the user is asking about
function detectService(message: string): string | null {
  const m = message.toLowerCase()
  if (m.includes('جواز')) return 'PASSPORT'
  if (m.includes('بطاقة') && !m.includes('صحية')) return 'ID-CARD'
  if (m.includes('رخصة') || m.includes('قيادة')) return 'LICENSE'
  if (m.includes('محل') || m.includes('سجل تجاري') || m.includes('تجاري')) return 'BUSINESS'
  if (m.includes('مخالفة') || m.includes('مرور')) return 'TRAFFIC'
  if (m.includes('ضرائب') || m.includes('ضرايب')) return 'TAX'
  return null
}

// Check if the message asks for requirements/docs
function asksForRequirements(message: string): boolean {
  const m = message.toLowerCase()
  return m.includes('اوراق') || m.includes('أوراق') || m.includes('مطلوب') || m.includes('اش يحتاج') || m.includes('وش يحتاج') || m.includes('المتطلبات')
}

// Check if the message is a personal/transactional query (Golden Rule 1)
function isPersonalQuery(message: string): boolean {
  const m = message.toLowerCase()
  return m.includes('معاملتي') || m.includes('طلبي') || m.includes('وين وصل') || m.includes('جوازي') ||
    m.includes('بطاقتي') || m.includes('رخصتي') || m.includes('عيال') || m.includes('عائلتي') ||
    m.includes('شيك على') || m.includes('جدد') || m.includes('كم باقي')
}

// Check if the message asks for office location
function asksForOffice(message: string): boolean {
  const m = message.toLowerCase()
  return (m.includes('وين') || m.includes('عنوان') || m.includes('مكان')) && (m.includes('مكتب') || m.includes('جواز') || m.includes('احوال') || m.includes('مرور') || m.includes('تجاري'))
}

// Check if the message asks for price
function asksForPrice(message: string): boolean {
  const m = message.toLowerCase()
  return m.includes('سعر') || m.includes('كم') || m.includes('رسوم') || m.includes('تكلفة') || m.includes('بكام')
}

// Handle office location query from Supabase (Golden Rule 2 - real data only).
// Production `offices` table has NO service_code column, so we match by service
// keyword in the office `name` and by city.
async function handleOfficeQuery(message: string, city?: string): Promise<string | null> {
  const serviceCode = detectService(message)
  if (!serviceCode) return null

  const keyword = SERVICE_OFFICE_KEYWORD[serviceCode]
  if (!keyword) return null

  const cities = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين']
  const detectedCity = cities.find((c) => message.includes(c)) || city || 'المكلا'

  // Match by city + name containing the service keyword (case-insensitive).
  const { data: office } = await supabase
    .from('offices')
    .select('name, address, phone, manager, city')
    .ilike('name', `%${keyword}%`)
    .eq('city', detectedCity)
    .limit(1)
    .maybeSingle()

  if (office) {
    let reply = `${office.name} - ${office.address || 'يتم التأكيد من المكتب'}`
    if (office.manager) reply += ` - المدير: ${office.manager}`
    if (office.phone && office.phone !== 'يتم التأكيد من المكتب') reply += ` - هاتف: ${office.phone}`
    else reply += ` - الهاتف: يتم التأكيد من المكتب`
    return reply
  }

  // Fallback: any office with the keyword (ignore city).
  const { data: anyOffice } = await supabase
    .from('offices')
    .select('name, address, phone, manager, city')
    .ilike('name', `%${keyword}%`)
    .limit(1)
    .maybeSingle()

  if (anyOffice) {
    let reply = `${anyOffice.name} - ${anyOffice.address || 'يتم التأكيد من المكتب'}`
    if (anyOffice.city) reply += ` (${anyOffice.city})`
    if (anyOffice.phone && anyOffice.phone !== 'يتم التأكيد من المكتب') reply += ` - هاتف: ${anyOffice.phone}`
    else reply += ` - الهاتف: يتم التأكيد من المكتب`
    return reply
  }

  return `هذه المعلومة يتم التأكيد من المكتب، تبي أرسل لك رقم المكتب؟`
}

// Handle request tracking from Supabase (Golden Rule 3).
// Production `applications` table stores progress/currentStep/rejectReason inside
// the `notes` JSON column. We filter non-draft requests by status != 'draft'.
async function handleTrackQuery(me: { id: string; name: string }): Promise<string> {
  const { data: latestReq } = await supabase
    .from('applications')
    .select('id, tracking_number, status, notes, service_title')
    .eq('user_id', me.id)
    .neq('status', 'draft')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (!latestReq) {
    return `ما عندك طلبات لحد الحين، اش تبي تنجز اليوم؟`
  }

  const notes = parseNotes(latestReq.notes)
  const svc = latestReq.service_title || 'خدمة'
  const track = latestReq.tracking_number
  const pct = typeof notes.progress === 'number' ? notes.progress : progressFromStatus(latestReq.status)
  const status = latestReq.status

  if (status === 'reviewing') {
    return `طلب ${svc} رقم ${track} قيد المراجعة عند الأدمن (${pct}%)، أول ما يقبله بخبرك.`
  }
  if (status === 'pending_fingerprint') {
    return `طلب ${svc} رقم ${track} مقبول (${pct}%)، باقي عليك تروح للبصمة، تبي عنوان المكتب؟`
  }
  if (status === 'pending_payment_confirm') {
    return `طلب ${svc} رقم ${track} بانتظار تأكيد الدفع (${pct}%).`
  }
  if (status === 'ready_for_pickup') {
    return `طلب ${svc} رقم ${track} جاهز للاستلام (${pct}%)، روح للمكتب واستلمه.`
  }
  if (status === 'completed') {
    return `طلب ${svc} رقم ${track} تم بنجاح.`
  }
  if (status === 'rejected') {
    return `طلب ${svc} رقم ${track} مرفوض${notes.rejectReason ? '، السبب: ' + notes.rejectReason : ''}.`
  }
  return `طلب ${svc} رقم ${track} وصل ${pct}%.`
}

// Handle family check from Supabase (Golden Rule 4)
async function handleFamilyCheck(me: { id: string; name: string }): Promise<string> {
  const { data: family } = await supabase
    .from('family_members')
    .select('name, passport_expiry')
    .eq('user_id', me.id)
    .order('created_at', { ascending: true })

  if (!family || family.length === 0) {
    return `ما عندك أفراد عائلة مضافين، اضغط على عائلتي في حسابي، وأضفهم، وأنا أشيك عليهم بعدها.`
  }
  const today = new Date()
  const results: string[] = []
  for (const f of family) {
    let status = 'تمام'
    if (f.passport_expiry) {
      const d = new Date(f.passport_expiry)
      if (!isNaN(d.getTime())) {
        const diff = Math.ceil((d.getTime() - today.getTime()) / (24 * 60 * 60 * 1000))
        if (diff < 0) status = 'جواز منتهي'
        else if (diff <= 30) status = `جواز بتنتهي بعد ${diff} يوم`
      }
    }
    results.push(`${f.name}: ${status}`)
  }
  const firstName = me.name.split(/\s+/)[0]
  return `هلا يا ${firstName}، ${results.join('، ')}.`
}

// Handle doc-check (Golden Rule 3). Supabase has no `wallet_cards` table, so we
// return a generic confirmation message.
async function handleDocCheck(me: { id: string; name: string }): Promise<string> {
  const firstName = me.name.split(/\s+/)[0]
  return `هلا يا ${firstName}، ما عندك بطاقات محفوظة حالياً، يتم التأكيد من المكتب.`
}

// ============ Conversation State Management ============
// The state tracks the conversation flow so the assistant remembers context
// across messages, page refreshes, and devices.

type ConvState = {
  activeGoal: string | null
  selectedService: string | null
  selectedRequestType: string | null
  selectedGovernorate: string | null
  selectedCity: string | null
  currentStep: string | null
  pendingQuestion: {
    field: string  // 'requestType' | 'governorate' | 'confirm' | 'service'
    text: string   // the question text shown to the user
    options: string[]  // valid short answers
  } | null
}

const EMPTY_STATE: ConvState = {
  activeGoal: null,
  selectedService: null,
  selectedRequestType: null,
  selectedGovernorate: null,
  selectedCity: null,
  currentStep: null,
  pendingQuestion: null,
}

const GOVERNORATES = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين']
const REQUEST_TYPES_PASSPORT = ['اول مرة', 'أول مرة', 'جديد', 'تجديد', 'بدل فاقد', 'بدل تالف']
const REQUEST_TYPES_IDCARD = ['اول مرة', 'أول مرة', 'تجديد', 'بدل فاقد', 'بدل تالف']

// Normalize Arabic text for matching (remove diacritics, unify alef/ya)
function normalizeAr(text: string): string {
  return text.trim()
    .replace(/[\u064B-\u0652]/g, '') // diacritics
    .replace(/[إأآا]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase()
}

// Check if a short answer matches any of the valid options
function matchesOption(answer: string, options: string[]): boolean {
  const a = normalizeAr(answer)
  return options.some(opt => normalizeAr(opt) === a || a.includes(normalizeAr(opt)))
}

// Detect the user's service intent from a message
function detectServiceIntent(message: string): string | null {
  const m = normalizeAr(message)
  if (m.includes('جواز') || m.includes('سفر') || m.includes('اسافر')) return 'PASSPORT'
  if (m.includes('بطاقه') && !m.includes('صحيه')) return 'ID-CARD'
  if (m.includes('رخصه') || m.includes('قياده')) return 'LICENSE'
  if (m.includes('محل') || m.includes('سجل تجاري') || m.includes('تجاري')) return 'BUSINESS'
  if (m.includes('مخالفه') || m.includes('مرور')) return 'TRAFFIC'
  if (m.includes('ضرائب') || m.includes('ضرايب') || m.includes('ضريبه')) return 'TAX'
  if (m.includes('شكوى') || m.includes('شكوي') || m.includes('اقتراح')) return 'COMPLAINT'
  return null
}

// Detect if the message is a correction (changing a previous selection)
function isCorrection(message: string): { field: string; value: string } | null {
  const m = normalizeAr(message)
  if (m.includes('لا') && m.includes('قصدي')) {
    // "لا، قصدي البطاقة" → change service
    const svc = detectServiceIntent(message)
    if (svc) return { field: 'service', value: svc }
  }
  if (m.includes('مش ذا') || m.includes('مو ذا')) {
    const svc = detectServiceIntent(message)
    if (svc) return { field: 'service', value: svc }
  }
  return null
}

// Check if the user wants to start over
function isRestart(message: string): boolean {
  const m = normalizeAr(message)
  return m.includes('نبدأ من جديد') || m.includes('ابدأ محادثه جديده') || m.includes('محادثه جديده') || m.includes('نبداء من جديد')
}

// Check if the message is a side question (price, docs, duration, office)
function isSideQuestion(message: string): string | null {
  const m = normalizeAr(message)
  if (m.includes('كم') && (m.includes('حقه') || m.includes('سعر') || m.includes('رسوم') || m.includes('تكلفه'))) return 'price'
  if (m.includes('الاوراق') || m.includes('المطلوب') || m.includes('وش يحتاج') || m.includes('اش يحتاج')) return 'docs'
  if (m.includes('المدة') || m.includes('كم يوم') || m.includes('مدة')) return 'duration'
  if (m.includes('وين') || m.includes('عنوان') || m.includes('مكان') || m.includes('فين')) return 'office'
  return null
}

// Stateful conversation engine — processes a message with full context
function processMessage(
  message: string,
  state: ConvState,
  me: { id: string; name: string; city: string } | null,
): { reply: string; newState: ConvState } {
  const msg = message.trim()
  const lower = normalizeAr(msg)
  const firstName = me ? (me.name.split(/\s+/)[0] || 'صديقي') : ''

  // 1) Restart
  if (isRestart(msg)) {
    return {
      reply: `تمام، بدأنا من جديد. اش تبي تنجز اليوم؟ جواز، بطاقة، رخصة، سجل تجاري، مخالفات، ضرائب، أو شكوى؟`,
      newState: { ...EMPTY_STATE },
    }
  }

  // 2) Correction — change service
  const correction = isCorrection(msg)
  if (correction && correction.field === 'service') {
    const newService = correction.value
    const newState: ConvState = {
      ...state,
      selectedService: newService,
      selectedRequestType: null,
      selectedGovernorate: null,
      pendingQuestion: {
        field: 'requestType',
        text: newService === 'PASSPORT'
          ? 'تمام، هل تريد إصدار جواز لأول مرة، أو تجديد، أو بدل فاقد؟'
          : 'تمام، هل تريد إصدار بطاقة لأول مرة، أو تجديد، أو بدل فاقد؟',
        options: REQUEST_TYPES_PASSPORT,
      },
    }
    return { reply: newState.pendingQuestion!.text, newState }
  }

  // 3) Handle pending question
  if (state.pendingQuestion) {
    const pq = state.pendingQuestion

    // Side question — answer it, keep the pending question
    const sideQ = isSideQuestion(msg)
    if (sideQ && state.selectedService) {
      const req = SERVICE_REQUIREMENTS[state.selectedService]
      let sideReply = ''
      if (sideQ === 'price') sideReply = `السعر يتم التأكيد من المكتب.`
      else if (sideQ === 'docs') sideReply = `تحتاج: ${req.docs}.`
      else if (sideQ === 'duration') sideReply = `المدة: ${req.duration}.`
      else if (sideQ === 'office') sideReply = `المكتب يتم التأكيد من الإدارة.`
      return { reply: `${sideReply} (سؤالك السابق: ${pq.text})`, newState: state }
    }

    // Check if the answer matches the pending question type
    if (pq.field === 'requestType') {
      const options = state.selectedService === 'PASSPORT' ? REQUEST_TYPES_PASSPORT : REQUEST_TYPES_IDCARD
      if (matchesOption(msg, options)) {
        // User answered the request type question
        let requestType = msg
        // Normalize "اول مرة" / "أول مرة" → "أول مرة"
        if (normalizeAr(msg).includes('اول مر')) requestType = 'أول مرة'

        const newState: ConvState = {
          ...state,
          selectedRequestType: requestType,
          pendingQuestion: {
            field: 'governorate',
            text: 'تمام، أي محافظة أنت؟ المكلا، عدن، صنعاء، إب، تعز، أو أبين؟',
            options: GOVERNORATES,
          },
        }
        return { reply: newState.pendingQuestion!.text, newState }
      }
    }

    if (pq.field === 'governorate') {
      const matchedGov = GOVERNORATES.find(g => normalizeAr(msg).includes(normalizeAr(g)))
      if (matchedGov) {
        const newState: ConvState = {
          ...state,
          selectedGovernorate: matchedGov,
          selectedCity: matchedGov,
          pendingQuestion: null,
          currentStep: 'ready_to_submit',
        }
        const svcName = state.selectedService === 'PASSPORT' ? 'جواز السفر'
          : state.selectedService === 'ID-CARD' ? 'البطاقة الشخصية'
          : state.selectedService === 'LICENSE' ? 'رخصة القيادة'
          : 'الخدمة'
        return {
          reply: `تمام، ${requestTypeLabel(state.selectedRequestType)} ${svcName} في ${matchedGov}. اضغط على زر "ابدأ الطلب" فوق عشان تقدم الطلب.`,
          newState,
        }
      }
    }

    if (pq.field === 'service') {
      // User is selecting a service from suggestions
      const svc = detectServiceIntent(msg)
      if (svc) {
        const newState: ConvState = {
          ...state,
          selectedService: svc,
          activeGoal: svc,
          pendingQuestion: {
            field: 'requestType',
            text: svc === 'PASSPORT'
              ? 'تمام، هل تريد إصدار جواز لأول مرة، أو تجديد، أو بدل فاقد؟'
              : 'تمام، هل تريد إصدار بطاقة لأول مرة، أو تجديد، أو بدل فاقد؟',
            options: REQUEST_TYPES_PASSPORT,
          },
        }
        return { reply: newState.pendingQuestion!.text, newState }
      }
    }
  }

  // 4) No pending question — detect new intent
  const intent = detectServiceIntent(msg)

  // Greetings
  if (/^(هلا|مرحبا|السلام|اهلا|أهلا|هاي|hi|hello|السلام عليكم)/i.test(msg)) {
    return {
      reply: `هلا يا ${firstName}، اش تبي تنجز اليوم؟ جواز، بطاقة، رخصة، سجل تجاري، مخالفات، ضرائب، أو شكوى؟`,
      newState: { ...EMPTY_STATE, pendingQuestion: { field: 'service', text: 'اش تبي تنجز؟', options: [] } },
    }
  }

  // "اشتي اسافر" → passport flow
  if (lower.includes('اسافر') || lower.includes('اشتي اسافر') || (lower.includes('سفر') && !lower.includes('سفري'))) {
    const newState: ConvState = {
      ...EMPTY_STATE,
      activeGoal: 'travel',
      selectedService: 'PASSPORT',
      pendingQuestion: {
        field: 'requestType',
        text: 'تمام، هل تريد إصدار جواز لأول مرة، أو تجديد، أو بدل فاقد؟',
        options: REQUEST_TYPES_PASSPORT,
      },
    }
    return { reply: newState.pendingQuestion!.text, newState }
  }

  // "اشتي اطلع بطاقة" → ID card flow
  if ((lower.includes('اطلق') || lower.includes('اطلع')) && lower.includes('بطاقه')) {
    const newState: ConvState = {
      ...EMPTY_STATE,
      activeGoal: 'id_card',
      selectedService: 'ID-CARD',
      pendingQuestion: {
        field: 'requestType',
        text: 'تمام، هل تريد إصدار بطاقة لأول مرة، أو تجديد، أو بدل فاقد؟',
        options: REQUEST_TYPES_IDCARD,
      },
    }
    return { reply: newState.pendingQuestion!.text, newState }
  }

  // "اشتي اقدم" → ask what service
  if (lower.includes('اشتي اقدم') || lower.includes('اشتي اقدم')) {
    return {
      reply: `تمام، تبي تقدم على وش؟ جواز، بطاقة، رخصة، سجل تجاري، ضرائب، أو شكوى؟`,
      newState: { ...EMPTY_STATE, pendingQuestion: { field: 'service', text: 'تبي تقدم على وش؟', options: [] } },
    }
  }

  // Direct service detection
  if (intent === 'PASSPORT') {
    const newState: ConvState = {
      ...EMPTY_STATE,
      activeGoal: 'passport',
      selectedService: 'PASSPORT',
      pendingQuestion: {
        field: 'requestType',
        text: 'تمام، هل تريد إصدار جواز لأول مرة، أو تجديد، أو بدل فاقد؟',
        options: REQUEST_TYPES_PASSPORT,
      },
    }
    return { reply: newState.pendingQuestion!.text, newState }
  }
  if (intent === 'ID-CARD') {
    const newState: ConvState = {
      ...EMPTY_STATE,
      activeGoal: 'id_card',
      selectedService: 'ID-CARD',
      pendingQuestion: {
        field: 'requestType',
        text: 'تمام، هل تريد إصدار بطاقة لأول مرة، أو تجديد، أو بدل فاقد؟',
        options: REQUEST_TYPES_IDCARD,
      },
    }
    return { reply: newState.pendingQuestion!.text, newState }
  }

  // Side questions without context
  const sideQ = isSideQuestion(msg)
  if (sideQ === 'price') return { reply: `السعر يتم التأكيد من المكتب.`, newState: state }
  if (sideQ === 'docs') return { reply: `تحتاج تحدد الخدمة أول: جواز، بطاقة، رخصة؟`, newState: state }

  // Complaints
  if (intent === 'COMPLAINT' || lower.includes('شكوى') || lower.includes('استغلال') || lower.includes('ابتزوني')) {
    return {
      reply: `أنا معك، اكتب لي ايش صار، وبلاغك بيكون سري تماماً.`,
      newState: { ...EMPTY_STATE, activeGoal: 'complaint' },
    }
  }

  // Traffic fines
  if (intent === 'TRAFFIC' || lower.includes('مخالفه')) {
    return {
      reply: `اكتب رقم اللوحة، وأنا أجيب لك المخالفات.`,
      newState: { ...EMPTY_STATE, activeGoal: 'traffic' },
    }
  }

  // Thanks
  if (/(شكرا|شكراً|مشكور|thanks|thank you|يعطيك العافية|يعطيك العافيه)/i.test(msg)) {
    return { reply: `العفو يا ${firstName}، أي خدمة أنا جاهز.`, newState: state }
  }

  // Default fallback
  return {
    reply: `عذراً، ما فهمت عليك. تبي جواز، بطاقة، رخصة، سجل تجاري، مخالفات، ضرائب، أو شكوى؟`,
    newState: { ...state, pendingQuestion: { field: 'service', text: 'اش تبي تنجز؟', options: [] } },
  }
}

function requestTypeLabel(rt: string | null): string {
  if (!rt) return ''
  if (normalizeAr(rt).includes('اول مر')) return 'إصدار أول مرة لـ'
  return rt + ' لـ'
}

// Main rule-based reply — now stateful
async function ruleBasedReply(
  message: string,
  me: { id: string; name: string; city: string } | null,
  history: Msg[],
  prevState: ConvState | null,
): Promise<{ reply: string; newState: ConvState }> {
  const state = prevState || { ...EMPTY_STATE }

  // Personal/transactional queries still handled separately (require login)
  const m = message.trim()
  const lower = m.toLowerCase()

  if (isPersonalQuery(m) && me) {
    if (m.includes('وين وصل') || m.includes('معاملتي') || m.includes('طلبي')) {
      const reply = await handleTrackQuery(me)
      return { reply, newState: state }
    }
  }

  // Process with state machine
  return processMessage(message, state, me)
}

// GET a specific chat with all its messages
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    const guestSessionId = req.headers.get('x-guest-session') || ''
    if (!me && !guestSessionId) return jsonError('غير مصرح', 401)

    const chatId = req.nextUrl.searchParams.get('chatId')
    if (!chatId) return jsonError('حدد المحادثة')

    const { data: chat, error } = await supabase
      .from('ai_chat_sessions')
      .select('id, title, user_id, guest_session_id')
      .eq('id', chatId)
      .limit(1)
      .maybeSingle()

    if (error) {
      console.error('assistant/chat GET error:', error.message)
      return jsonError('فشل تحميل المحادثة', 500)
    }
    if (!chat) return jsonError('المحادثة غير موجودة', 404)
    if (me && chat.user_id !== me.id) return jsonError('المحادثة غير موجودة', 404)
    if (!me && chat.guest_session_id !== guestSessionId) return jsonError('المحادثة غير موجودة', 404)

    const { data: messages, error: msgError } = await supabase
      .from('ai_chat_messages')
      .select('id, role, content, created_at')
      .eq('session_id', chatId)
      .order('created_at', { ascending: true })

    if (msgError) {
      console.error('assistant/chat GET messages error:', msgError.message)
    }

    return json({
      chat: {
        id: chat.id,
        title: chat.title,
        messages: (messages || []).map((m) => ({
          id: m.id, role: m.role, content: m.content,
          createdAt: new Date(m.created_at).toISOString(),
        })),
      },
    })
  })
}

// POST send a message
export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    const guestSessionId = req.headers.get('x-guest-session') || ''
    if (!me && !guestSessionId) return jsonError('غير مصرح', 401)

    const body = await req.json()
    const { message, history, chatId } = body as { message?: string; history?: Msg[]; chatId?: string }
    if (!message) return jsonError('اكتب رسالة')

    const historyArr: Msg[] = Array.isArray(history) ? history : []

    // Ensure chat session exists in ai_chat_sessions
    let activeChatId = chatId
    if (!activeChatId) {
      const { data: newChat, error: createErr } = await supabase
        .from('ai_chat_sessions')
        .insert({
          user_id: me ? me.id : null,
          guest_session_id: me ? null : guestSessionId,
          title: message.slice(0, 40),
        })
        .select('id')
        .single()

      if (createErr || !newChat) {
        console.error('assistant/chat POST create session error:', createErr?.message)
        return jsonError('فشل إنشاء المحادثة', 500)
      }
      activeChatId = newChat.id
    } else {
      // Verify the chat belongs to the caller
      const { data: existing } = await supabase
        .from('ai_chat_sessions')
        .select('id, user_id, guest_session_id')
        .eq('id', activeChatId)
        .limit(1)
        .maybeSingle()
      if (!existing) return jsonError('المحادثة غير موجودة', 404)
      if (me && existing.user_id !== me.id) return jsonError('المحادثة غير موجودة', 404)
      if (!me && existing.guest_session_id !== guestSessionId) return jsonError('المحادثة غير موجودة', 404)
    }

    // Save user message in ai_chat_messages
    const { error: userMsgErr } = await supabase
      .from('ai_chat_messages')
      .insert({ session_id: activeChatId, role: 'user', content: message })
    if (userMsgErr) {
      console.error('assistant/chat POST save user message error:', userMsgErr.message)
    }

    // Generate reply - stateful conversation engine
    // Load conversation state from the chat session
    const { data: chatRow } = await supabase
      .from('ai_chat_sessions')
      .select('title')
      .eq('id', activeChatId)
      .limit(1)
      .maybeSingle()

    // Parse state from title (stored as JSON in title field as fallback)
    let prevState: ConvState | null = null
    if (chatRow?.title) {
      try {
        const parsed = JSON.parse(chatRow.title)
        if (parsed && parsed.pendingQuestion !== undefined) {
          prevState = parsed as ConvState
        }
      } catch { /* title is plain text, no state */ }
    }

    const { reply, newState } = await ruleBasedReply(
      message,
      me ? { id: me.id, name: me.name, city: me.city } : null,
      historyArr,
      prevState,
    )

    // Save the new state back to the chat session (in title field as JSON)
    // Only if state is non-empty (has pendingQuestion or activeGoal)
    if (newState.pendingQuestion || newState.activeGoal || newState.selectedService) {
      await supabase
        .from('ai_chat_sessions')
        .update({ title: JSON.stringify(newState), updated_at: new Date().toISOString() })
        .eq('id', activeChatId)
    } else if (prevState) {
      // State was cleared (e.g., restart) — update title to plain text
      await supabase
        .from('ai_chat_sessions')
        .update({ title: reply.slice(0, 40), updated_at: new Date().toISOString() })
        .eq('id', activeChatId)
    }

    // Save assistant reply in ai_chat_messages
    const { error: asstMsgErr } = await supabase
      .from('ai_chat_messages')
      .insert({ session_id: activeChatId, role: 'assistant', content: reply })
    if (asstMsgErr) {
      console.error('assistant/chat POST save assistant message error:', asstMsgErr.message)
    }

    // Bump updated_at on the session so chat list ordering stays correct
    await supabase
      .from('ai_chat_sessions')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', activeChatId)

    return json({ reply, chatId: activeChatId, state: newState })
  })
}

// DELETE a chat
export async function DELETE(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    const guestSessionId = req.headers.get('x-guest-session') || ''
    if (!me && !guestSessionId) return jsonError('غير مصرح', 401)

    const chatId = req.nextUrl.searchParams.get('chatId')
    if (!chatId) return jsonError('حدد المحادثة')

    const { data: chat, error } = await supabase
      .from('ai_chat_sessions')
      .select('id, user_id, guest_session_id')
      .eq('id', chatId)
      .limit(1)
      .maybeSingle()

    if (error) {
      console.error('assistant/chat DELETE load error:', error.message)
      return jsonError('فشل تحميل المحادثة', 500)
    }
    if (!chat) return jsonError('المحادثة غير موجودة', 404)
    if (me && chat.user_id !== me.id) return jsonError('المحادثة غير موجودة', 404)
    if (!me && chat.guest_session_id !== guestSessionId) return jsonError('المحادثة غير موجودة', 404)

    // Delete messages first, then the session.
    await supabase.from('ai_chat_messages').delete().eq('session_id', chatId)
    await supabase.from('ai_chat_sessions').delete().eq('id', chatId)

    return json({ ok: true })
  })
}
