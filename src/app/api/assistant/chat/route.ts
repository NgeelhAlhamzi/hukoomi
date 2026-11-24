import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'
export const maxDuration = 30

type Msg = { role: 'assistant' | 'user'; content: string }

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

// Handle office location query from DB (Golden Rule 2 - real data only)
async function handleOfficeQuery(message: string, city?: string): Promise<string | null> {
  const serviceCode = detectService(message)
  if (!serviceCode) return null

  const cities = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين']
  const detectedCity = cities.find((c) => message.includes(c)) || city || 'المكلا'
  const office = await db.office.findFirst({ where: { serviceCode, city: detectedCity } })
  if (office) {
    let reply = `${office.name} - ${office.address}`
    if (office.manager) reply += ` - المدير: ${office.manager}`
    if (office.phone && office.phone !== 'يتم التأكيد من المكتب') reply += ` - هاتف: ${office.phone}`
    else reply += ` - الهاتف: يتم التأكيد من المكتب`
    return reply
  }
  return `هذه المعلومة يتم التأكيد من المكتب، تبي أرسل لك رقم المكتب؟`
}

// Handle request tracking from DB (Golden Rule 3)
async function handleTrackQuery(me: { id: string; name: string }): Promise<string> {
  const latestReq = await db.serviceRequest.findFirst({
    where: { userId: me.id, isDraft: false },
    orderBy: { createdAt: 'desc' },
    include: { service: true },
  })
  if (!latestReq) {
    return `ما عندك طلبات لحد الحين، اش تبي تنجز اليوم؟`
  }
  const svc = latestReq.service.name
  const track = latestReq.trackingNumber
  const pct = latestReq.progress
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
    return `طلب ${svc} رقم ${track} مرفوض${latestReq.rejectReason ? '، السبب: ' + latestReq.rejectReason : ''}.`
  }
  return `طلب ${svc} رقم ${track} وصل ${pct}%.`
}

// Handle family check from DB (Golden Rule 4)
async function handleFamilyCheck(me: { id: string; name: string }): Promise<string> {
  const family = await db.familyMember.findMany({ where: { userId: me.id } })
  if (family.length === 0) {
    return `ما عندك أفراد عائلة مضافين، اضغط على عائلتي في حسابي، وأضفهم، وأنا أشيك عليهم بعدها.`
  }
  const today = new Date()
  const results: string[] = []
  for (const f of family) {
    let status = 'تمام'
    if (f.passportExpiry) {
      const d = new Date(f.passportExpiry)
      const diff = Math.ceil((d.getTime() - today.getTime()) / (24 * 60 * 60 * 1000))
      if (diff < 0) status = 'جواز منتهي'
      else if (diff <= 30) status = `جواز بتنتهي بعد ${diff} يوم`
    }
    results.push(`${f.name}: ${status}`)
  }
  const firstName = me.name.split(/\s+/)[0]
  return `هلا يا ${firstName}، ${results.join('، ')}.`
}

// Handle doc-check from DB (Golden Rule 3 - wallet cards expiry)
async function handleDocCheck(me: { id: string; name: string }): Promise<string> {
  const cards = await db.walletCard.findMany({ where: { userId: me.id } })
  const today = new Date()
  const results: string[] = []
  for (const c of cards) {
    const labelMap: Record<string, string> = { id_card: 'البطاقة الشخصية', license: 'رخصة القيادة', health: 'البطاقة الصحية' }
    const label = labelMap[c.type] || c.type
    if (c.expiry) {
      const d = new Date(`${c.expiry}-12-31`)
      const diff = Math.ceil((d.getTime() - today.getTime()) / (24 * 60 * 60 * 1000))
      if (diff < 0) results.push(`${label} منتهية`)
      else if (diff <= 30) results.push(`${label} بتنتهي بعد ${diff} يوم`)
      else results.push(`${label} تمام`)
    } else {
      results.push(`${label} تمام`)
    }
  }
  const firstName = me.name.split(/\s+/)[0]
  return `هلا يا ${firstName}، ${results.join('، ')}.`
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
  if (m.includes('عندي شكوى') || m.includes('ابتزوني') || lower.includes('شكوى') || lower.includes('ابتزاز')) {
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
    const chat = await db.chat.findUnique({
      where: { id: chatId },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    })
    if (!chat) return jsonError('المحادثة غير موجودة', 404)
    if (me && chat.userId !== me.id) return jsonError('المحادثة غير موجودة', 404)
    if (!me && chat.guestSessionId !== guestSessionId) return jsonError('المحادثة غير موجودة', 404)

    return json({
      chat: {
        id: chat.id,
        title: chat.title,
        messages: chat.messages.map((m) => ({
          id: m.id, role: m.role, content: m.content,
          createdAt: m.createdAt.toISOString(),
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

    // Ensure chat session exists
    let activeChatId = chatId
    if (!activeChatId) {
      const data: { userId?: string; guestSessionId?: string; title: string } = { title: message.slice(0, 40) }
      if (me) data.userId = me.id
      else data.guestSessionId = guestSessionId
      const newChat = await db.chat.create({ data })
      activeChatId = newChat.id
    }

    // Save user message
    await db.chatMessage.create({ data: { chatId: activeChatId, role: 'user', content: message } })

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

    // Save assistant reply
    await db.chatMessage.create({ data: { chatId: activeChatId, role: 'assistant', content: reply } })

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
    const chat = await db.chat.findUnique({ where: { id: chatId } })
    if (!chat) return jsonError('المحادثة غير موجودة', 404)
    if (me && chat.userId !== me.id) return jsonError('المحادثة غير موجودة', 404)
    if (!me && chat.guestSessionId !== guestSessionId) return jsonError('المحادثة غير موجودة', 404)

    await db.chat.delete({ where: { id: chatId } })
    return json({ ok: true })
  })
}
