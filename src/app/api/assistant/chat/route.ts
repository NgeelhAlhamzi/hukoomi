import { NextRequest } from 'next/server'
import { json, jsonError, handleApiError } from '@/lib/api'
import { getCurrentUser } from '@/lib/auth'

export const runtime = 'nodejs'
export const maxDuration = 30

// Rule-based responses for the 4 quick intents + free-form fallback.
// The LLM is used as enhancement, but rule-based ensures the chat NEVER stops.

type Msg = { role: 'assistant' | 'user'; content: string }

function ruleBasedReply(message: string, userName: string, history: Msg[]): string {
  const m = message.trim()
  const lower = m.toLowerCase()

  // Quick intents
  if (m.includes('اشتي اقطع جواز') || lower.includes('جواز')) {
    return `تمام يا ${userName}، اش اسمك الثلاثي؟`
  }
  if (m.includes('اشتي بطاقة') || m.includes('بطاقة شخصية')) {
    return `تمام، بطاقتك في الديس بالمكلا، جهز شهادة الميلاد وفصيلة الدم، وأنا أبدأ لك الطلب. تبي أبدأ الآن؟`
  }
  if (m.includes('اشتي افتح محل') || m.includes('سجل تجاري') || lower.includes('محل')) {
    return `تمام، أول شي سدد الضرائب، بعدين السجل التجاري، بعدين رخصة المحل، أنا رتبت لك كل شي. اش اسمك؟`
  }
  if (m.includes('عندي مخالفة') || lower.includes('مخالفة')) {
    return `اكتب رقم اللوحة أو انطقه بالصوت، وأنا أجيب لك المخالفات.`
  }
  if (m.includes('استعلام') || lower.includes('استعلام')) {
    return `اكتب رقم طلبك (مثل PASS-XXXXXX) وأجيب لك حالته.`
  }

  // Ask for name follow-up
  const lastAssistant = [...history].reverse().find((x) => x.role === 'assistant')
  if (lastAssistant && (lastAssistant.content.includes('اسمك الثلاثي') || lastAssistant.content.includes('اسمك'))) {
    return `تمام ${m.split(' ')[0]}، اش رقم هويتك؟`
  }
  // Ask for ID follow-up
  if (lastAssistant && lastAssistant.content.includes('رقم هويتك')) {
    return `تمام، عبّيت لك الاستمارة، راجعيها في طلباتي. تبغى أبدأ طلب جواز السفر الآن؟ اضغط على زر "ابدأ الطلب" في صفحة جواز السفر.`
  }
  if (lastAssistant && lastAssistant.content.includes('رقم اللوحة')) {
    return `ما لقيت مخالفات على اللوحة ${m}، إذا عندك مخالفات جديدة راح تظهر في صفحة مخالفاتي.`
  }

  // Greetings
  if (/^(مرحبا|السلام|اهلا|أهلا|هاي|hi|hello)/i.test(m)) {
    return `أهلاً وسهلاً يا ${userName}! أنا المساعد حكومي. اقدر اساعدك في: جواز سفر، بطاقة شخصية، رخصة قيادة، سجل تجاري، أو مخالفات مرور. اضغط على أحد الأزرار فوق أو اكتب طلبك.`
  }
  // Thanks
  if (/(شكرا|شكراً|مشكور|thanks|thank you)/i.test(m)) {
    return `العفو يا ${userName}، أي خدمة أنا جاهز.`
  }
  // Help
  if (m.includes('مساعدة') || lower.includes('help')) {
    return `الخدمات المتاحة:
1- جواز سفر (يحتاج بصمة مرة وحدة)
2- بطاقة شخصية (أونلاين بالكامل)
3- رخصة قيادة (يحتاج حضور)
4- سجل تجاري (يحتاج حضور)
5- مخالفات مرور (استعلام فوري)

اكتب الخدمة اللي تبيها أو اضغط على زر منها فوق.`
  }

  // Default
  return `تمام، فهمت. اقدر اساعدك في الخدمات الحكومية: جواز، بطاقة، رخصة، سجل تجاري، مخالفات. أي وحدة منهم تبي؟`
}

export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { message, history } = body as { message?: string; history?: Msg[] }
    if (!message) return jsonError('اكتب رسالة')

    const historyArr: Msg[] = Array.isArray(history) ? history : []
    const userName = me.name.split(' ')[0] || 'صديقي'

    // Try LLM enhancement (non-blocking, fallback to rule-based)
    let reply = ''
    try {
      const ZAI = (await import('z-ai-web-dev-sdk')).default
      const zai = await ZAI.create()
      const systemPrompt = `أنت "حكومي"، مساعد ذكي لتطبيق خدمات حكومية يمنية. تتكلم باللهجة اليمنية بشكل ودود ومختصر. المواطن اسمه ${me.name} من مدينة ${me.city}. 
الخدمات المتاحة:
- جواز سفر (PASSPORT) - يحتاج بصمة مرة واحدة، 4 أيام
- بطاقة شخصية (ID-CARD) - أونلاين بالكامل، 1 يوم، صلاحية 10 سنوات
- رخصة قيادة (LICENSE) - يحتاج حضور، 2 يوم
- سجل تجاري (BUSINESS) - يحتاج حضور، 5 أيام
- مخالفات مرور (TRAFFIC) - استعلام فوري مجاني

المكاتب متوفرة في: المكلا، عدن، صنعاء، إب، تعز.
الأسعار: "يتم التأكيد من المكتب" - لا تخترع أسعاراً.

عندما يطلب المواطن خدمة، اسأله عن اسمه الثلاثي ثم رقم هويته ثم وجهه لبدء الطلب. اجعل ردودك قصيرة وودودة كأنك تتكلم في واتساب.`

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

    return json({ reply })
  })
}
