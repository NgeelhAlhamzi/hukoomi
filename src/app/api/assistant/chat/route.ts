import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'
export const maxDuration = 30

type Msg = { role: 'assistant' | 'user'; content: string }

function ruleBasedReply(message: string, userName: string, history: Msg[]): string {
  const m = message.trim()
  const lower = m.toLowerCase()

  // Quick intents - keep replies to max 2 lines, calm and brief
  if (m.includes('اشتي اقطع جواز') || (lower.includes('جواز') && !lower.includes('مخالفة'))) {
    return `تمام، اش اسمك الثلاثي؟`
  }
  if (m.includes('اشتي بطاقة')) {
    return `تمام، جهز شهادة الميلاد وفصيلة الدم، وأنا أبدأ لك الطلب.`
  }
  if (m.includes('اشتي افتح محل') || m.includes('سجل تجاري')) {
    return `تمام، أول شي سدد الضرائب، بعدين السجل التجاري، بعدين رخصة المحل.`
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
  if (m.includes('استعلام')) {
    return `اكتب رقم طلبك (مثل HUK-2026-001) وأجيب لك حالته.`
  }

  // Ask for name follow-up
  const lastAssistant = [...history].reverse().find((x) => x.role === 'assistant')
  if (lastAssistant && (lastAssistant.content.includes('اسمك الثلاثي') || lastAssistant.content.includes('اسم المحل'))) {
    return `تمام، اش رقم هويتك؟`
  }
  // Ask for ID follow-up
  if (lastAssistant && lastAssistant.content.includes('رقم هويتك')) {
    return `تمام، عبّيت لك الاستمارة، راجعيها في طلباتي.`
  }
  if (lastAssistant && lastAssistant.content.includes('رقم اللوحة')) {
    return `ما لقيت مخالفات على اللوحة ${m}، تأكد من الرقم وحاول مرة ثانية.`
  }

  // Greetings
  if (/^(مرحبا|السلام|اهلا|أهلا|هاي|hi|hello)/i.test(m)) {
    return `أهلاً وسهلاً يا ${userName}، اضغط على أحد الأزرار فوق أو اكتب طلبك.`
  }
  // Thanks
  if (/(شكرا|شكراً|مشكور|thanks|thank you)/i.test(m)) {
    return `العفو يا ${userName}، أي خدمة أنا جاهز.`
  }
  // Help
  if (m.includes('مساعدة') || lower.includes('help')) {
    return `الخدمات: جواز، بطاقة، رخصة، سجل تجاري، مخالفات، ضرائب، شكوى. اضغط على زر منها فوق.`
  }

  // 3-strike rule: count recent "didn't understand" fallbacks
  const recentFallbacks = [...history].reverse().slice(0, 6).filter(
    (x) => x.role === 'assistant' && (
      x.content.startsWith('عذراً، ما فهمت') ||
      x.content.startsWith('تمام، فهمت')
    )
  ).length
  if (recentFallbacks >= 3) {
    return `عشان أساعدك بسرعة، اضغط على واحد من الأزرار اللي فوق: جواز، بطاقة، محل، ضرائب، شكوى.`
  }

  // Default - unclear
  return `عذراً، ما فهمت عليك، ممكن توضح لي؟ تبي جواز، بطاقة، محل، ضرائب، أو شكوى؟`
}

// GET a specific chat with all its messages
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const chatId = req.nextUrl.searchParams.get('chatId')
    if (!chatId) return jsonError('حدد المحادثة')
    const chat = await db.chat.findUnique({
      where: { id: chatId },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    })
    if (!chat || chat.userId !== me.id) return jsonError('المحادثة غير موجودة', 404)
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
// persists user message + assistant reply to DB
export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { message, history, chatId } = body as { message?: string; history?: Msg[]; chatId?: string }
    if (!message) return jsonError('اكتب رسالة')

    const historyArr: Msg[] = Array.isArray(history) ? history : []
    const userName = me.name.split(' ')[0] || 'صديقي'

    // Ensure we have a chat session; create one if not provided
    let activeChatId = chatId
    if (!activeChatId) {
      const newChat = await db.chat.create({ data: { userId: me.id, title: message.slice(0, 40) } })
      activeChatId = newChat.id
    }

    // Save user message
    await db.chatMessage.create({ data: { chatId: activeChatId, role: 'user', content: message } })

    // Try LLM enhancement (non-blocking, fallback to rule-based)
    let reply = ''
    try {
      const ZAI = (await import('z-ai-web-dev-sdk')).default
      const zai = await ZAI.create()
      const systemPrompt = `أنت "حكومي"، مساعد خدمات حكومية يمنية. اللهجة اليمنية البسيطة: "تمام، حاضر، أبشر". المواطن اسمه ${me.name} من ${me.city}.
قواعد صارمة:
- ردك سطرين كحد أقصى، هادئ ومحترم ومختصر.
- لا تكرر نفس السؤال أكثر من مرتين.
- لا تخترع أسعاراً أو أرقام جوال - قل "يتم التأكيد من المكتب".
- إذا الكلام غير واضح قل: "عذراً، ما فهمت عليك، ممكن توضح لي؟ تبي جواز، بطاقة، محل، ضرائب، أو شكوى؟"
الخدمات: جواز سفر، بطاقة شخصية، رخصة قيادة، سجل تجاري، مخالفات مرور، سداد الضرائب، وشكاوى/ابتزاز (سرية).
عند طلب خدمة: اسأل اسمه الثلاثي ثم رقم هويته ثم وجهه لبدء الطلب.`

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

    // Save assistant reply
    await db.chatMessage.create({ data: { chatId: activeChatId, role: 'assistant', content: reply } })

    return json({ reply, chatId: activeChatId })
  })
}

// DELETE a chat (and all its messages - cascading)
export async function DELETE(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const chatId = req.nextUrl.searchParams.get('chatId')
    if (!chatId) return jsonError('حدد المحادثة')
    const chat = await db.chat.findUnique({ where: { id: chatId } })
    if (!chat || chat.userId !== me.id) return jsonError('المحادثة غير موجودة', 404)
    await db.chat.delete({ where: { id: chatId } })
    return json({ ok: true })
  })
}
