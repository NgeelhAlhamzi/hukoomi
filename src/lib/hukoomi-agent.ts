// =====================================================================
// Hukoomi AI Agent — Main handler with LLM + Function Calling
// =====================================================================

import { supabase } from './supabase'
import { statusLabel, statusPercent } from './status'
import { SYSTEM_PROMPT } from './hukoomi-prompt'
import { TOOL_DEFINITIONS, executeTool, type ToolResult } from './hukoomi-tools'

export type HukoomiAction =
  | { type: 'view_requests' }
  | { type: 'login' }
  | { type: 'register' }
  | { type: 'traffic_service' }
  | { type: 'pay', trackingNumber?: string }
  | { type: 'open_service', serviceCode?: string }
  | { type: 'track_request', requestId?: string }

export type HukoomiReply = {
  reply: string
  actions: HukoomiAction[]
  state: Record<string, unknown>
  trackingNumber?: string
  cards?: unknown[]
}

type ConversationContext = {
  selectedService?: string
  selectedRequestType?: string
  selectedRequestId?: string
  pendingConfirmation?: string
  lastIntent?: string
}

// In-memory context per user/guest (simple, per-instance)
const contextStore = new Map<string, ConversationContext>()

function getContext(key: string): ConversationContext {
  if (!contextStore.has(key)) contextStore.set(key, {})
  return contextStore.get(key)!
}

function setContext(key: string, ctx: ConversationContext) {
  contextStore.set(key, ctx)
}

// Detect if the user needs login for a personal question
function needsLogin(message: string): boolean {
  const m = message.toLowerCase()
  // Only personal questions about the user's own requests/documents require login.
  // Questions about service prices, requirements, durations, offices do NOT require login.
  const personalPatterns = [
    /وين وصل|طلبي|معاملتي|طلباتي/,
    /شيك على (اوراقي|جوازي|بطاقتي|رخصتي)/,
    /عائلتي|عيالي|حسابي|اشعاراتي|اشوف طلباتي/,
    /كم عندي طلبات|قدني قدمت|قدي قدمت/,
    /ناقصني|شيك على اوراقي/,
  ]
  // Exclude questions that are clearly about general service info
  // (even if they contain keywords like "جوازي" in "كم سعر جوازي")
  const generalInfoPatterns = [
    /كم (سعر|حقه|حق|رسوم|بياخذ|بيحط|بكام|يوم|وقت|مدة)/,
    /(اوراق|متطلبات|مطلوب|وثايق|وثائق|مستندات) (ل|لقطع|لاستخراج|لجواز|لبطاقة|لرخصة|لسجل)/,
    /فين|وين (مكتب|الجوازات|الاحوال|المرور|الضرائب)/,
  ]
  const isPersonal = personalPatterns.some((p) => p.test(m))
  const isGeneralInfo = generalInfoPatterns.some((p) => p.test(m))
  // If it matches general info patterns, it's not a personal question
  if (isGeneralInfo) return false
  return isPersonal
}

// Detect intent from message (for context management)
function detectIntent(message: string): string {
  const m = message.toLowerCase()
  if (/^(هلا|مرحبا|السلام|اهلا|هاي|hi|hello)/.test(m.trim())) return 'greeting'
  if (/اشتي اطلع|ابي اطلع|ابغى اطلع|استخرج|اقطع/.test(m)) return 'create_request'
  if (/ضاع|فقدته|ما القاه/.test(m)) return 'lost_replacement'
  if (/تخرب|تعطل|انكسر|تالف/.test(m)) return 'damaged_replacement'
  if (/انتهى|خلص|انتهت صلاحيته/.test(m)) return 'renewal'
  if (/كم (حقه|بيحط|بكام|حقها)/.test(m)) return 'service_fees'
  if (/كم (بياخذ|ياخذ|يوم|وقت)/.test(m)) return 'service_duration'
  if (/ (اوراق|متطلبات|مطلوب|وثايق|وثائق)/.test(m)) return 'service_requirements'
  if (/ (مكتب|عنوان|فين|وين)/.test(m)) return 'office_location'
  if (/وين وصل|طلبي|معاملتي|قدني قدمت/.test(m)) return 'track_request'
  if (/ناقصني|شيك على اوراقي/.test(m)) return 'missing_documents'
  if (/اشعاراتي|وصلني شي/.test(m)) return 'notifications'
  return 'general'
}

// Detect service from message
function detectService(message: string): string | null {
  const m = message.toLowerCase()
  if (/جواز|سفر/.test(m)) return 'PASSPORT'
  if (/بطاقه|بطاقة|احوال|هويه|هوية/.test(m)) return 'ID-CARD'
  if (/رخصه|رخصة|قياده|قيادة|سوق|ساوق/.test(m)) return 'LICENSE'
  if (/سجل|تجاري|محل|شركه/.test(m)) return 'BUSINESS'
  if (/مخالفه|مخالفة|مرور|سير/.test(m)) return 'TRAFFIC'
  if (/ضرايب|ضرائب|ضريبه|ضريبة/.test(m)) return 'TAX'
  return null
}

// Detect request type from message
function detectRequestType(message: string): string | null {
  const m = message.toLowerCase()
  if (/ضاع|فقدته|بدل فاقد|فاقد/.test(m)) return 'بدل فاقد'
  if (/تخرب|تعطل|تالف|بدل تالف/.test(m)) return 'بدل تالف'
  if (/انتهى|خلص|تجديد|جدد/.test(m)) return 'تجديد'
  if (/جديد|اول مره|أول مرة|اطلع|استخرج/.test(m)) return 'جديد'
  return null
}

// Format tool results for the LLM
function formatToolResult(toolName: string, result: ToolResult): string {
  if (!result.success) {
    return `أداة ${toolName} فشلت: ${result.user_message || 'خطأ غير معروف'}`
  }
  return JSON.stringify(result.data)
}

// Main handler
export async function handleHukoomiMessage(
  message: string,
  stateIn: Record<string, unknown>,
  user: { id: string; name: string; role: string; city?: string } | null,
): Promise<HukoomiReply> {
  const contextKey = user?.id || 'guest'
  const ctx = getContext(contextKey)

  // Update context based on message
  const intent = detectIntent(message)
  const service = detectService(message)
  const requestType = detectRequestType(message)

  if (service) ctx.selectedService = service
  if (requestType) ctx.selectedRequestType = requestType
  ctx.lastIntent = intent

  // Handle login-required questions for guests
  if (!user && needsLogin(message)) {
    setContext(contextKey, ctx)
    return {
      reply: 'سجل دخول أولاً، وبعدها أنا أتابع لك كل شي.',
      actions: [{ type: 'login' }, { type: 'register' }],
      state: ctx,
    }
  }

  // Handle greeting
  if (intent === 'greeting') {
    const firstName = user?.name?.split(/\s+/)[0] || ''
    setContext(contextKey, ctx)
    return {
      reply: `هلا${firstName ? ' يا ' + firstName : ''}، اش تبي تنجز اليوم؟ تقدر تسألني عن الخدمات، الأسعار، المتطلبات، أو المكاتب.`,
      actions: [],
      state: ctx,
    }
  }

  // Try LLM with Function Calling
  try {
    const ZAI = (await import('z-ai-web-dev-sdk')).default
    const zai = await ZAI.create()

    // Build conversation history (last 6 messages)
    const historyMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
      { role: 'system', content: SYSTEM_PROMPT },
    ]

    // Add user authentication status
    if (user) {
      historyMessages.push({
        role: 'system',
        content: `المستخدم مسجل دخول باسم "${user.name}". يمكنه الوصول لطلباته وإشعاراته. لا تطلب منه تسجيل الدخول.`,
      })
    } else {
      historyMessages.push({
        role: 'system',
        content: 'المستخدم ضيف (غير مسجل دخول). الأسئلة الشخصية تتطلب تسجيل دخول.',
      })
    }

    // Add context info
    if (ctx.selectedService) {
      historyMessages.push({
        role: 'system',
        content: `السياق الحالي: الخدمة المحددة = ${ctx.selectedService}${ctx.selectedRequestType ? ', نوع الطلب = ' + ctx.selectedRequestType : ''}`,
      })
    }

    // Add user message
    historyMessages.push({ role: 'user', content: message })

    // Call LLM with tools
    const completion = await zai.chat.completions.create({
      messages: historyMessages,
      tools: TOOL_DEFINITIONS,
      tool_choice: 'auto',
      thinking: { type: 'disabled' },
    } as Record<string, unknown>)

    const responseMessage = completion.choices?.[0]?.message
    if (!responseMessage) {
      throw new Error('No response from model')
    }

    // Check if the model wants to call tools
    let finalReply = responseMessage.content || ''
    const actions: HukoomiAction[] = []

    if (responseMessage.tool_calls && Array.isArray(responseMessage.tool_calls) && responseMessage.tool_calls.length > 0) {
      // Execute each tool call
      const toolResults: string[] = []

      for (const toolCall of responseMessage.tool_calls) {
        const toolName = toolCall.function?.name
        if (!toolName) continue

        let args: Record<string, unknown> = {}
        try {
          args = JSON.parse(toolCall.function?.arguments || '{}')
        } catch { /* ignore parse error */ }

        // Inject user's city for office queries if not provided
        if (toolName === 'list_offices' && !args.city && user?.city) {
          args.city = user.city
        }

        const result = await executeTool(toolName, args, user?.id || null)
        toolResults.push(formatToolResult(toolName, result))

        // Add actions based on tool results
        if (toolName === 'list_my_requests' && result.success) {
          actions.push({ type: 'view_requests' })
        }
        if (toolName === 'get_request_details' && result.success) {
          const data = result.data as { id: string; trackingNumber: string }
          actions.push({ type: 'track_request', requestId: data.id })
        }
      }

      // If tools were called, get final response from LLM with tool results
      if (toolResults.length > 0) {
        try {
          const followUp = await zai.chat.completions.create({
            messages: [
              ...historyMessages,
              {
                role: 'assistant',
                content: responseMessage.content || '',
                tool_calls: responseMessage.tool_calls,
              },
              ...toolResults.map((r, i) => ({
                role: 'tool' as const,
                tool_call_id: responseMessage.tool_calls[i]?.id || `call_${i}`,
                content: r,
              })),
            ],
            thinking: { type: 'disabled' },
          } as Record<string, unknown>)

          finalReply = followUp.choices?.[0]?.message?.content || finalReply
        } catch (e) {
          // If follow-up fails, use the tool results directly
          console.error('Hukoomi follow-up error:', e)
        }
      }
    }

    // Fallback if reply is empty
    if (!finalReply || finalReply.trim().length === 0) {
      finalReply = 'ما فهمت عليك تماماً. تقدر تسألني عن: الخدمات، الأسعار، المتطلبات، المكاتب، أو طلباتك.'
    }

    setContext(contextKey, ctx)

    return {
      reply: finalReply,
      actions,
      state: ctx,
    }
  } catch (e) {
    console.error('Hukoomi LLM error:', e)

    // Fallback to simple rule-based response
    setContext(contextKey, ctx)

    // Try to handle common questions without LLM
    if (intent === 'service_fees' || intent === 'service_requirements' || intent === 'service_duration') {
      const svc = service || ctx.selectedService
      if (svc) {
        try {
          const { data: services } = await supabase
            .from('services')
            .select('title, price, duration_days, required_docs')
            .eq('is_active', true)

          const keyword = svc === 'PASSPORT' ? 'جواز'
            : svc === 'ID-CARD' ? 'بطاقة'
            : svc === 'LICENSE' ? 'رخصة'
            : svc === 'BUSINESS' ? 'تجاري'
            : svc === 'TRAFFIC' ? 'مخالفات'
            : 'ضرائب'

          const found = (services || []).find((s: { title: string }) => s.title.includes(keyword))
          if (found) {
            if (intent === 'service_fees') {
              const price = (found as { price: number | null }).price
              return {
                reply: price && price > 0 ? `سعر ${found.title}: ${price} ريال` : `سعر ${found.title}: يتم التأكيد من المكتب`,
                actions: [],
                state: ctx,
              }
            }
            if (intent === 'service_duration') {
              const days = (found as { duration_days: number | null }).duration_days
              return {
                reply: days ? `مدة ${found.title}: ${days} أيام` : `مدة ${found.title}: يتم التأكيد من المكتب`,
                actions: [],
                state: ctx,
              }
            }
          }
        } catch { /* ignore */ }
      }
    }

    return {
      reply: 'صار خطأ بسيط، حاول مرة ثانية. تقدر تسألني عن: الخدمات، الأسعار، المتطلبات، المكاتب، أو طلباتك.',
      actions: [],
      state: ctx,
    }
  }
}
