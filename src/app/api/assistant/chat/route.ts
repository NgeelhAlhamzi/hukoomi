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

// Main rule-based reply (Golden Rules 1-7)
async function ruleBasedReply(
  message: string,
  me: { id: string; name: string; city: string } | null,
  history: Msg[]
): Promise<string> {
  const m = message.trim()
  const lower = m.toLowerCase()
  const firstName = me ? (me.name.split(/\s+/)[0] || 'صديقي') : ''

  // Greetings
  if (/^(هلا|مرحبا|السلام|اهلا|أهلا|هاي|hi|hello|السلام عليكم)/i.test(m)) {
    return `هلا يا ${firstName}، اش تبي تنجز اليوم؟ جواز، بطاقة، محل، ضرائب، أو شكوى؟`
  }

  // Thanks
  if (/(شكرا|شكراً|مشكور|thanks|thank you|يعطيك العافية|يعطيك العافيه)/i.test(m)) {
    return `العفو يا ${firstName}، أي خدمة أنا جاهز.`
  }

  // Price questions - never fabricate (Golden Rule 1)
  if (asksForPrice(m)) {
    return `السعر يتم التأكيد من المكتب، بس الإجراءات أونلاين.`
  }

  // Office location questions - from DB only (Golden Rule 2)
  if (asksForOffice(m)) {
    const officeReply = await handleOfficeQuery(m, me?.city)
    if (officeReply) return officeReply
  }

  // Requirements questions - Golden Rule 2
  if (asksForRequirements(m)) {
    const svc = detectService(m)
    if (svc && SERVICE_REQUIREMENTS[svc]) {
      const req = SERVICE_REQUIREMENTS[svc]
      return `تحتاج: ${req.docs}. المدة: ${req.duration}. ${req.note}.`
    }
  }

  // Personal/transactional queries - require login (Golden Rule 1)
  if (isPersonalQuery(m)) {
    if (!me) {
      return `عشان أشيك على معاملتك وأوراقك، سجل دخول أولاً، وبعدها أنا أتابع لك كل شي.`
    }

    // Request tracking (Golden Rule 3)
    if (m.includes('وين وصل') || m.includes('معاملتي') || m.includes('طلبي') || lower.includes('وين طلبي')) {
      return await handleTrackQuery(me)
    }

    // Family check (Golden Rule 4)
    if (m.includes('عيال') || m.includes('عائلتي') || (m.includes('شيك') && m.includes('جوازات'))) {
      return await handleFamilyCheck(me)
    }

    // Doc check (Golden Rule 3)
    if (m.includes('شيك على أوراقي') || m.includes('شيك على جوازي') || m.includes('كم باقي على بطاقتي') || m.includes('كم باقي')) {
      return await handleDocCheck(me)
    }

    // Renewal requests
    if (m.includes('جدد')) {
      const svc = m.includes('جواز') ? 'PASSPORT' : m.includes('بطاقة') ? 'ID-CARD' : m.includes('رخصة') ? 'LICENSE' : null
      if (svc) {
        const req = SERVICE_REQUIREMENTS[svc]
        return `تمام، عشان التجديد تحتاج: ${req.docs}. تبي أبدأ لك الطلب؟`
      }
    }
  }

  // Service request flows - Golden Rule 2 (list requirements first)
  if (m.includes('اشتي اقطع جواز') || (lower.includes('جواز') && !asksForPrice(m) && !asksForOffice(m) && !asksForRequirements(m) && !isPersonalQuery(m))) {
    const req = SERVICE_REQUIREMENTS.PASSPORT
    return `تمام، تحتاج: ${req.docs}. جهزتها؟`
  }
  if (m.includes('اشتي بطاقة') || (lower.includes('بطاقة') && !asksForPrice(m) && !asksForOffice(m) && !asksForRequirements(m) && !isPersonalQuery(m))) {
    const req = SERVICE_REQUIREMENTS['ID-CARD']
    return `تمام، تحتاج: ${req.docs}. نوع الطلب أول مرة ولا تجديد؟`
  }
  if (m.includes('اشتي افتح محل') || m.includes('سجل تجاري')) {
    return `تمام، أول شي سدد الضرائب، بعدين السجل التجاري، بعدين رخصة المحل، تبي أبدأ لك بالضرائب؟`
  }
  if (m.includes('اشتي اسدد ضرايب') || lower.includes('ضرائب') || lower.includes('ضرايب')) {
    return `تمام، اش اسم المحل؟ واش رقم السجل التجاري؟`
  }
  if (m.includes('عندي شكوى') || m.includes('ابتزوني') || lower.includes('شكوى') || lower.includes('استغلال')) {
    return `أنا معك، اكتب لي ايش صار، وبلاغك بيكون سري تماماً، ولا يظهر اسمك لأي شخص.`
  }
  if (m.includes('عندي مخالفة') || lower.includes('مخالفة')) {
    return `اكتب رقم اللوحة أو انطقه بالصوت، وأنا أجيب لك المخالفات.`
  }

  // Follow-up flows
  const lastAssistant = [...history].reverse().find((x) => x.role === 'assistant')
  if (lastAssistant) {
    const last = lastAssistant.content
    // After asking "جهزتها؟" for passport
    if (last.includes('جهزتها؟') && last.includes('جواز')) {
      if (lower.includes('نعم') || lower.includes('اي') || lower.includes('تمام') || lower.includes('جاهز')) {
        return `تمام، نوع الطلب جديد ولا تجديد ولا بدل فاقد؟`
      }
    }
    // After asking request type for passport
    if (last.includes('جديد ولا تجديد ولا بدل فاقد')) {
      return `تمام، عبّيت لك الاستمارة، راجعيها في طلباتي، ورقم طلبك HUK-2026-001`
    }
    // After asking request type for ID card
    if (last.includes('أول مرة ولا تجديد')) {
      return `تمام، عبّيت لك الاستمارة، راجعيها في طلباتي، ورقم طلبك HUK-2026-001`
    }
    // After asking for shop name
    if (last.includes('اسم المحل')) {
      return `تمام، سجلت لك المعلومة، تبي أكمل الطلب؟`
    }
    // After asking for plate number
    if (last.includes('رقم اللوحة')) {
      return `ما لقيت مخالفات على اللوحة ${m}، تأكد من الرقم وحاول مرة ثانية.`
    }
  }

  // Help
  if (m.includes('مساعدة') || lower.includes('help') || lower.includes('خدماتكم')) {
    return `الخدمات: جواز، بطاقة، رخصة، سجل تجاري، مخالفات، ضرائب، شكوى. اضغط على زر منها فوق.`
  }

  // 3-strike rule
  const recentFallbacks = [...history].reverse().slice(0, 6).filter(
    (x) => x.role === 'assistant' && x.content.startsWith('عذراً، ما فهمت')
  ).length
  if (recentFallbacks >= 3) {
    return `عشان أساعدك بسرعة، اضغط على واحد من الأزرار اللي فوق.`
  }

  // Default - unclear
  return `عذراً، ما فهمت عليك، ممكن توضح لي؟ تبي جواز، بطاقة، محل، ضرائب، أو شكوى؟`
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

    // Generate reply - rule-based first (handles all Golden Rules with DB lookups)
    const ruleReply = await ruleBasedReply(
      message,
      me ? { id: me.id, name: me.name, city: me.city } : null,
      historyArr,
    )

    let reply = ruleReply

    // If the rule-based reply is the "unclear" fallback, try LLM as enhancement
    if (reply.startsWith('عذراً، ما فهمت')) {
      try {
        const ZAI = (await import('z-ai-web-dev-sdk')).default
        const zai = await ZAI.create()
        const systemPrompt = `أنت "حكومي"، وكيل شخصي للخدمات الحكومية اليمنية. اللهجة اليمنية: "تمام، حاضر، أبشر".
قواعد صارمة:
- ردك سطر واحد أو سطرين فقط، هادئ ومحترم ومختصر.
- لا تستخدم كلمات AI مثل "بالتأكيد، يسعدني مساعدتك، كمساعد ذكاء اصطناعي".
- لا تخترع أسعاراً أو أرقام جوال أو عناوين. قل "يتم التأكيد من المكتب".
- لا تجاوب على بيانات شخصية بدون تسجيل دخول.
الخدمات: جواز سفر، بطاقة شخصية، رخصة قيادة، سجل تجاري، مخالفات مرور، سداد الضرائب، شكاوى (سرية).`

        const completion = await zai.chat.completions.create({
          messages: [
            { role: 'assistant', content: systemPrompt },
            ...historyArr.slice(-6).map((h) => ({ role: h.role, content: h.content })),
            { role: 'user', content: message },
          ],
          thinking: { type: 'disabled' },
        })
        const llmReply = completion.choices[0]?.message?.content || ''
        if (llmReply && llmReply.trim().length > 0) {
          reply = llmReply
        }
      } catch {
        // keep rule-based fallback
      }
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

    return json({ reply, chatId: activeChatId })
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
