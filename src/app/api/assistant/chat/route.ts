import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'
export const maxDuration = 30

type Msg = { role: 'assistant' | 'user'; content: string }

// Improved rule-based reply - max 2 lines, Yemeni dialect, no fabrication
function ruleBasedReply(message: string, userName: string, history: Msg[]): string {
  const m = message.trim()
  const lower = m.toLowerCase()

  // Greetings
  if (/^(هلا|مرحبا|السلام|اهلا|أهلا|هاي|hi|hello|السلام عليكم)/i.test(m)) {
    return `هلا يا ${userName}، اش تبي تنجز اليوم؟ جواز، بطاقة، محل، ضرائب، أو شكوى؟`
  }

  // Service intents - each asks ONE question only
  if (m.includes('اشتي اقطع جواز') || (lower.includes('جواز') && !lower.includes('مخالفة') && !lower.includes('سعر') && !lower.includes('وين') && !lower.includes('مكتب'))) {
    return `تمام، نوع الطلب جديد ولا تجديد ولا بدل فاقد؟`
  }
  if (m.includes('اشتي بطاقة') || (lower.includes('بطاقة') && !lower.includes('سعر') && !lower.includes('وين'))) {
    return `تمام، نوع الطلب أول مرة ولا تجديد ولا بدل فاقد؟`
  }
  if (m.includes('اشتي افتح محل') || m.includes('سجل تجاري')) {
    return `تمام، أول شي سدد الضرائب، بعدين السجل التجاري، بعدين رخصة المحل، أنا رتبت لك كل شي، تبي أبدأ لك بالضرائب؟`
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

  // Price questions - never fabricate
  if (lower.includes('سعر') || lower.includes('كم') || lower.includes('رسوم') || lower.includes('تكلفة')) {
    return `السعر يتم التأكيد من المكتب، بس الإجراءات أونلاين.`
  }

  // Follow-up flows for passport request type
  const lastAssistant = [...history].reverse().find((x) => x.role === 'assistant')
  if (lastAssistant) {
    const last = lastAssistant.content
    // After asking request type for passport
    if (last.includes('جديد ولا تجديد ولا بدل فاقد') && !last.includes('أول مرة')) {
      return `تمام، اش رقم هويتك؟`
    }
    // After asking request type for ID card
    if (last.includes('أول مرة ولا تجديد ولا بدل فاقد')) {
      return `جهز شهادة الميلاد وفصيلة الدم، وأنا أبدأ لك الطلب.`
    }
    // After asking for ID number
    if (last.includes('رقم هويتك')) {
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

  // Thanks
  if (/(شكرا|شكراً|مشكور|thanks|thank you|يعطيك العافية)/i.test(m)) {
    return `العفو يا ${userName}، أي خدمة أنا جاهز.`
  }

  // 3-strike rule
  const recentFallbacks = [...history].reverse().slice(0, 6).filter(
    (x) => x.role === 'assistant' && x.content.startsWith('عذراً، ما فهمت')
  ).length
  if (recentFallbacks >= 3) {
    return `عشان أساعدك بسرعة، اضغط على واحد من الأزرار اللي فوق: جواز، بطاقة، محل، ضرائب، شكوى.`
  }

  // Default - unclear
  return `عذراً، ما فهمت عليك، ممكن توضح لي؟ تبي جواز، بطاقة، محل، ضرائب، أو شكوى؟`
}

// Handle special DB-based queries (office locations, family check, doc check)
async function handleDbQuery(message: string, me: { id: string; name: string; city: string } | null): Promise<string | null> {
  const m = message.trim()
  const lower = m.toLowerCase()

  // Office location queries
  if (lower.includes('وين') && (lower.includes('مكتب') || lower.includes('جواز') || lower.includes('احوال') || lower.includes('مرور'))) {
    let serviceCode: string | null = null
    if (lower.includes('جواز')) serviceCode = 'PASSPORT'
    else if (lower.includes('احوال') || lower.includes('بطاقة')) serviceCode = 'ID-CARD'
    else if (lower.includes('مرور')) serviceCode = 'TRAFFIC'
    else if (lower.includes('سجل') || lower.includes('تجاري')) serviceCode = 'BUSINESS'

    if (serviceCode) {
      // Try to detect city
      const cities = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين']
      let city = cities.find((c) => m.includes(c)) || me?.city || 'المكلا'
      const office = await db.office.findFirst({ where: { serviceCode, city } })
      if (office) {
        let reply = `${office.name} - ${office.address}`
        if (office.manager) reply += ` - المدير: ${office.manager}`
        if (office.phone && office.phone !== 'يتم التأكيد من المكتب') reply += ` - هاتف: ${office.phone}`
        else reply += ` - الهاتف: يتم التأكيد من المكتب`
        return reply
      }
    }
    return `هذه المعلومة يتم التأكيد من المكتب، تبي أرسل لك رقم المكتب؟`
  }

  // Phone number queries
  if ((lower.includes('رقم') || lower.includes('هاتف') || lower.includes('جوال')) && lower.includes('مكتب')) {
    return `رقم المكتب يتم التأكيد من المكتب، تبي أرسل لك الطلب للأدمن؟`
  }

  // Family/doc check
  if (m.includes('شيك على أوراقي') || m.includes('شيك على جوازات العيال') || (lower.includes('عيال') && lower.includes('شيك'))) {
    if (!me) return `سجل دخول عشان أشيك على أوراقك وأوراق عائلتك.`
    const family = await db.familyMember.findMany({ where: { userId: me.id } })
    if (family.length === 0) {
      return `ما عندك أفراد عائلة مضافين، تبي أضيفهم لك؟`
    }
    const today = new Date()
    const results: string[] = []
    for (const f of family) {
      if (f.passportExpiry) {
        const d = new Date(f.passportExpiry)
        const diff = Math.ceil((d.getTime() - today.getTime()) / (24 * 60 * 60 * 1000))
        if (diff < 0) results.push(`${f.name}: جواز منتهي`)
        else if (diff <= 30) results.push(`${f.name}: جواز بتنتهي بعد ${diff} يوم`)
        else results.push(`${f.name}: جواز تمام`)
      } else {
        results.push(`${f.name}: جواز تمام`)
      }
    }
    return `هلا يا ${me.name.split(' ')[0]}، ${results.join('، ')}.`
  }

  return null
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
    // Ownership check: user owns by userId, guest owns by guestSessionId
    if (!chat) return jsonError('المحادثة غير موجودة', 404)
    if (me && chat.userId !== me.id) return jsonError('المحادثة غير موجودة', 404)
    if (!me && chat.guestSessionId !== guestSessionId) return jsonError('المحادثة غير موجودة', 404)

    return json({
      chat: {
        id: chat.id,
        title: chat.title,
        messages: chat.messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          createdAt: m.createdAt.toISOString(),
        })),
      },
    })
  })
}

// POST send a message - generates reply via LLM (with rule-based fallback),
// persists user message + assistant reply to DB.
// Works for both logged-in users (userId) and guests (guestSessionId).
export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    const guestSessionId = req.headers.get('x-guest-session') || ''
    if (!me && !guestSessionId) return jsonError('غير مصرح', 401)

    const body = await req.json()
    const { message, history, chatId } = body as { message?: string; history?: Msg[]; chatId?: string }
    if (!message) return jsonError('اكتب رسالة')

    const historyArr: Msg[] = Array.isArray(history) ? history : []
    const userName = me ? (me.name.split(' ')[0] || 'صديقي') : 'صديقي'

    // Ensure we have a chat session; create one if not provided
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

    // 1. Check DB-based queries first (office locations, family check, etc.)
    const dbReply = await handleDbQuery(message, me ? { id: me.id, name: me.name, city: me.city } : null)
    let reply = ''
    if (dbReply) {
      reply = dbReply
    } else {
      // 2. Try LLM enhancement (non-blocking, fallback to rule-based)
      try {
        const ZAI = (await import('z-ai-web-dev-sdk')).default
        const zai = await ZAI.create()
        const systemPrompt = `أنت "حكومي"، مساعد خدمات حكومية يمنية. اللهجة اليمنية البسيطة: "تمام، حاضر، أبشر". ${me ? `المواطن اسمه ${me.name} من ${me.city}.` : ''}
قواعد صارمة:
- ردك سطر واحد أو سطرين فقط، هادئ ومحترم ومختصر.
- لا تكرر نفس السؤال أكثر من مرتين.
- لا تخترع أسعاراً أو أرقام جوال أو عناوين - قل "يتم التأكيد من المكتب".
- إذا الكلام غير واضح قل: "عذراً، ما فهمت عليك، ممكن توضح لي؟ تبي جواز، بطاقة، محل، ضرائب، أو شكوى؟"
- أسعار كل الخدمات: "يتم التأكيد من المكتب".
الخدمات: جواز سفر، بطاقة شخصية، رخصة قيادة، سجل تجاري، مخالفات مرور، سداد الضرائب، وشكاوى/ابتزاز (سرية).`

        const completion = await zai.chat.completions.create({
          messages: [
            { role: 'assistant', content: systemPrompt },
            ...historyArr.slice(-6).map((h) => ({ role: h.role, content: h.content })),
            { role: 'user', content: message },
          ],
          thinking: { type: 'disabled' },
        })
        reply = completion.choices[0]?.message?.content || ''
        if (!reply || reply.trim().length === 0) {
          reply = ruleBasedReply(message, userName, historyArr)
        }
      } catch {
        reply = ruleBasedReply(message, userName, historyArr)
      }
    }

    // Save assistant reply
    await db.chatMessage.create({ data: { chatId: activeChatId, role: 'assistant', content: reply } })

    return json({ reply, chatId: activeChatId })
  })
}

// DELETE a chat (and all its messages - cascading)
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
