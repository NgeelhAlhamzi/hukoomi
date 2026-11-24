'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { useAppStore } from '@/store/use-app-store'
import { useToast } from '@/hooks/use-toast'
import {
  X, Send, Mic, Volume2, VolumeX, Sparkles, Plus, History, Trash2, ArrowRight, Phone,
} from 'lucide-react'
import { cn } from '@/lib/utils'

type Msg = { role: 'assistant' | 'user'; content: string; id: string }
type ChatSummary = { id: string; title: string; updatedAt: string; preview: string }

const QUICK_BUTTONS = [
  { label: 'شيك على أوراقي', text: 'شيك على أوراقي' },
  { label: 'جدد جوازي', text: 'جدد جوازي' },
  { label: 'جدد بطاقتي', text: 'جدد بطاقتي' },
  { label: 'عندي مخالفة', text: 'عندي مخالفة' },
]

// SpeechRecognition type augmentation
type SpeechRecognitionEvent = { results: { 0: { 0: { transcript: string } } } }
type SpeechRecognitionLike = {
  lang: string
  continuous: boolean
  interimResults: boolean
  start: () => void
  stop: () => void
  onresult: ((e: SpeechRecognitionEvent) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
}

const WELCOME_MSG = (name?: string) => ({
  id: 'welcome',
  role: 'assistant' as const,
  content: name
    ? `هلا يا ${name.split(' ')[0]}، أنا حكومي، مساعدك الشخصي. شيكت لك على أوراقك اليوم، تبي أخبرك؟`
    : 'هلا، أنا حكومي، مساعدك الشخصي. سجل دخول عشان أقدر أشيك على أوراقك وأساعدك.',
})

export function HukoomiAssistant() {
  const user = useAppStore((s) => s.user)
  const requireAuth = useAppStore((s) => s.requireAuth)
  const { toast } = useToast()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Msg[]>([WELCOME_MSG(user?.name)])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [autoSpeak, setAutoSpeak] = useState(false)
  const [listening, setListening] = useState(false)
  const [voiceSupported, setVoiceSupported] = useState(true)

  // chat session state
  const [chatId, setChatId] = useState<string | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [chats, setChats] = useState<ChatSummary[]>([])
  const [loadingChats, setLoadingChats] = useState(false)

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const msgIdRef = useRef(0)

  // Detect support
  useEffect(() => {
    if (typeof window === 'undefined') return
    const SR = (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition
      || (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    const synth = window.speechSynthesis
    if (!SR && !synth) {
      setVoiceSupported(false)
    }
  }, [])

  // Auto-load most recent chat when user logs in (so chats persist across sessions/devices)
  useEffect(() => {
    if (!user) return
    let active = true
    const loadLatest = async () => {
      try {
        const res = await fetch('/api/assistant/chats')
        const data = await res.json()
        if (!active) return
        const list = data.chats || []
        if (list.length > 0) {
          // Load the most recent chat
          const latest = list[0]
          const chatRes = await fetch(`/api/assistant/chat?chatId=${latest.id}`)
          const chatData = await chatRes.json()
          if (!active) return
          if (chatData.chat && chatData.chat.messages.length > 0) {
            setChatId(chatData.chat.id)
            setMessages(chatData.chat.messages.map((m: { id: string; role: string; content: string }) => ({
              id: m.id, role: m.role as 'assistant' | 'user', content: m.content,
            })))
          }
        }
      } catch {
        // silent - fall back to welcome message
      }
    }
    loadLatest()
    return () => { active = false }
  }, [user])

  // Auto-scroll
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, loading])

  const speak = useCallback((text: string) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return
    try {
      window.speechSynthesis.cancel()
      const utter = new SpeechSynthesisUtterance(text)
      utter.lang = 'ar-SA'
      utter.rate = 0.95
      utter.pitch = 1
      const voices = window.speechSynthesis.getVoices()
      const arVoice = voices.find((v) => v.lang.startsWith('ar'))
      if (arVoice) utter.voice = arVoice
      window.speechSynthesis.speak(utter)
    } catch {
      // silently fail - text is the primary channel
    }
  }, [])

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel()
    }
  }, [])

  const send = useCallback(async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || loading) return

    // Require auth - guest must login to chat (so chats persist)
    if (!user) {
      requireAuth('سجل دخول عشان تستخدم المساعد')
      return
    }

    const userMsg: Msg = { id: `u${msgIdRef.current++}`, role: 'user', content: trimmed }
    const newHistory = [...messages, userMsg]
    setMessages(newHistory)
    setInput('')
    setLoading(true)

    // Proactive doc-check intent - handled locally via check-docs API
    const checkIntents = ['شيك على أوراقي', 'شيك أوراقي', 'شيك علي أوراقي', 'فحص الأوراق', 'جدد جوازي', 'جدد بطاقتي']
    if (checkIntents.some((ci) => trimmed.includes(ci) || trimmed.includes('شيك'))) {
      try {
        const r = await fetch('/api/assistant/check-docs')
        const d = await r.json()
        let reply = d.summary || 'شيكت على أوراقك، كل شي تمام.'
        // For "جدد" intents with issues, offer to renew
        if (trimmed.includes('جدد') && d.hasIssues) {
          reply += ' تبي أرفع لك طلب التجديد الحين؟'
        }
        const aMsg: Msg = { id: `a${msgIdRef.current++}`, role: 'assistant', content: reply }
        setMessages((prev) => [...prev, aMsg])
        if (autoSpeak) speak(reply)
      } catch {
        const aMsg: Msg = { id: `a${msgIdRef.current++}`, role: 'assistant', content: 'ما قدرت أشيك على أوراقك الحين، حاول مرة ثانية.' }
        setMessages((prev) => [...prev, aMsg])
      } finally {
        setLoading(false)
      }
      return
    }

    try {
      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          chatId,
          history: newHistory.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        }),
      })
      const data = await res.json()
      const reply = data.reply || 'عذراً، ما قدرت أفهم. اكتب طلبك مرة ثانية.'
      if (data.chatId && data.chatId !== chatId) setChatId(data.chatId)
      const aMsg: Msg = { id: `a${msgIdRef.current++}`, role: 'assistant', content: reply }
      setMessages((prev) => [...prev, aMsg])
      if (autoSpeak) speak(reply)
    } catch {
      const aMsg: Msg = {
        id: `a${msgIdRef.current++}`,
        role: 'assistant',
        content: 'صار خطأ بسيط، حاول مرة ثانية. الكتابة شغالة.',
      }
      setMessages((prev) => [...prev, aMsg])
    } finally {
      setLoading(false)
    }
  }, [messages, loading, autoSpeak, speak, user, requireAuth, chatId])

  // SpeechRecognition
  const toggleMic = useCallback(() => {
    if (typeof window === 'undefined') return
    const SR = (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition
      || (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition
    if (!SR) {
      toast({
        title: 'متصفحك لا يدعم الصوت',
        description: 'يمكنك استخدام الكتابة',
      })
      return
    }
    if (listening) {
      recognitionRef.current?.stop()
      setListening(false)
      return
    }
    try {
      const rec = new SR()
      rec.lang = 'ar-SA'
      rec.continuous = false
      rec.interimResults = false
      rec.onresult = (e: SpeechRecognitionEvent) => {
        const transcript = e.results[0][0].transcript
        setInput(transcript)
        setListening(false)
        setTimeout(() => send(transcript), 200)
      }
      rec.onerror = () => {
        setListening(false)
        toast({ title: 'ما قدرت أسمعك', description: 'حاول مرة ثانية أو اكتب' })
      }
      rec.onend = () => setListening(false)
      rec.start()
      setListening(true)
      recognitionRef.current = rec
    } catch {
      setListening(false)
      toast({ title: 'متصفحك لا يدعم الصوت', description: 'يمكنك استخدام الكتابة' })
    }
  }, [listening, send, toast])

  // Load chat history list
  const loadChats = useCallback(async () => {
    if (!user) return
    setLoadingChats(true)
    try {
      const res = await fetch('/api/assistant/chats')
      const data = await res.json()
      setChats(data.chats || [])
    } catch {
      // silent
    } finally {
      setLoadingChats(false)
    }
  }, [user])

  // Open a past chat
  const openChat = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/assistant/chat?chatId=${id}`)
      const data = await res.json()
      if (data.chat) {
        setChatId(data.chat.id)
        setMessages(data.chat.messages.map((m: { id: string; role: string; content: string }) => ({
          id: m.id, role: m.role as 'assistant' | 'user', content: m.content,
        })))
        setShowHistory(false)
      }
    } catch {
      toast({ title: 'تعذر فتح المحادثة', variant: 'destructive' })
    }
  }, [toast])

  // Start new chat
  const newChat = useCallback(() => {
    setChatId(null)
    setMessages([WELCOME_MSG(user?.name)])
    setShowHistory(false)
  }, [user])

  // Delete current chat
  const deleteCurrentChat = useCallback(async () => {
    if (!chatId) {
      newChat()
      return
    }
    if (!confirm('متأكد من مسح هذه المحادثة؟ راح تنحذف نهائياً.')) return
    try {
      await fetch(`/api/assistant/chat?chatId=${chatId}`, { method: 'DELETE' })
      toast({ title: 'تم مسح المحادثة ✓' })
      newChat()
    } catch {
      toast({ title: 'تعذر المسح', variant: 'destructive' })
    }
  }, [chatId, newChat, toast])

  if (!user) {
    // Guest: show button that requires auth
    return (
      <button
        onClick={() => requireAuth('سجل دخول عشان تستخدم حكومي')}
        className="fixed bottom-20 left-4 z-40 size-14 rounded-full bg-primary text-primary-foreground shadow-xl hover:scale-105 transition flex items-center justify-center"
        aria-label="افتح المساعد حكومي"
      >
        <span className="text-2xl font-extrabold text-accent leading-none" style={{ fontFamily: 'var(--font-amiri), serif' }}>ح</span>
      </button>
    )
  }

  return (
    <>
      {/* Floating button - 56px circle with gold "ح" */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-20 left-4 z-40 size-14 rounded-full bg-primary text-primary-foreground shadow-xl hover:scale-105 transition flex items-center justify-center"
          aria-label="افتح المساعد حكومي"
        >
          <span className="text-2xl font-extrabold text-accent leading-none" style={{ fontFamily: 'var(--font-amiri), serif' }}>ح</span>
        </button>
      )}

      {/* Chat window - 85% height on mobile so bottom nav stays visible */}
      {open && (
        <div className="fixed bottom-16 left-0 right-0 sm:left-5 sm:right-auto z-50 w-full sm:w-[400px] h-[85vh] sm:h-[600px] sm:max-h-[85vh] bg-card shadow-2xl flex flex-col sm:rounded-2xl border-2 border-accent/40 overflow-hidden">
          {/* Header */}
          <div className="bg-primary text-primary-foreground px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Avatar className="size-9 border-2 border-accent">
                <AvatarFallback className="bg-accent text-primary font-extrabold" style={{ fontFamily: 'var(--font-amiri), serif' }}>
                  ح
                </AvatarFallback>
              </Avatar>
              <div>
                <div className="font-bold leading-tight flex items-center gap-1">
                  حكومي
                </div>
                <div className="text-xs text-green-300 flex items-center gap-1">
                  <span className="size-2 rounded-full bg-green-400 inline-block" /> متصل الآن
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Button variant="ghost" size="icon" className="size-8 text-primary-foreground hover:bg-primary-foreground/20" aria-label="مكالمة صوتية">
                <Phone className="size-4" />
              </Button>
              <div className="flex items-center gap-1 text-xs">
                <Volume2 className="size-3.5 text-accent" />
                <Switch
                  checked={autoSpeak}
                  onCheckedChange={(v) => {
                    setAutoSpeak(v)
                    if (!v) stopSpeaking()
                  }}
                  aria-label="تشغيل الصوت التلقائي"
                />
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 text-primary-foreground hover:bg-primary-foreground/20"
                onClick={() => { stopSpeaking(); setOpen(false) }}
              >
                <X className="size-4" />
              </Button>
            </div>
          </div>

          {/* Chat control bar: new / history / clear */}
          <div className="bg-primary-foreground/5 border-b border-border px-2 py-1.5 flex items-center gap-1">
            <Button size="sm" variant="ghost" onClick={newChat} className="h-8 text-xs gap-1 text-primary">
              <Plus className="size-3.5" /> محادثة جديدة
            </Button>
            <Button size="sm" variant="ghost" onClick={() => { setShowHistory((v) => !v); if (!showHistory) loadChats() }} className="h-8 text-xs gap-1 text-primary">
              <History className="size-3.5" /> محادثاتي السابقة
            </Button>
            <Button size="sm" variant="ghost" onClick={deleteCurrentChat} className="h-8 text-xs gap-1 text-destructive mr-auto">
              <Trash2 className="size-3.5" /> مسح
            </Button>
          </div>

          {/* Voice not supported notice */}
          {!voiceSupported && (
            <div className="bg-yellow-50 border-b border-yellow-200 px-3 py-2 text-xs text-yellow-800 text-center">
              متصفحك لا يدعم الصوت، يمكنك استخدام الكتابة
            </div>
          )}

          {/* History panel */}
          {showHistory && (
            <div className="border-b border-border bg-white max-h-[40%] overflow-y-auto scroll-area">
              {loadingChats ? (
                <div className="p-4 text-center text-sm text-muted-foreground">جاري التحميل...</div>
              ) : chats.length === 0 ? (
                <div className="p-4 text-center text-sm text-muted-foreground">لا توجد محادثات سابقة</div>
              ) : (
                chats.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => openChat(c.id)}
                    className="w-full text-right p-3 border-b border-border hover:bg-secondary transition flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-sm text-primary truncate">{c.title || 'محادثة'}</div>
                      <div className="text-[11px] text-muted-foreground truncate">{c.preview || '—'}</div>
                    </div>
                    <ArrowRight className="size-4 text-accent shrink-0" />
                  </button>
                ))
              )}
            </div>
          )}

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 bg-secondary p-3 overflow-y-auto scroll-area">
            <div className="space-y-3">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={cn(
                    'flex bubble-in',
                    m.role === 'user' ? 'justify-start' : 'justify-end'
                  )}
                >
                  <div
                    className={cn(
                      'max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm shadow-sm relative',
                      m.role === 'user'
                        ? 'bg-primary text-primary-foreground rounded-bl-sm'
                        : 'bg-white text-foreground border border-border rounded-br-sm'
                    )}
                  >
                    <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                    {m.role === 'assistant' && m.id !== 'welcome' && (
                      <button
                        onClick={() => speak(m.content)}
                        className="absolute -bottom-2 -left-2 size-7 rounded-full bg-accent text-primary shadow flex items-center justify-center hover:scale-110 transition"
                        aria-label="استمع للرسالة"
                        title="استمع"
                      >
                        <Volume2 className="size-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {loading && (
                <div className="flex justify-end">
                  <div className="bg-white border border-border rounded-2xl rounded-br-sm px-4 py-3">
                    <div className="flex gap-1">
                      <span className="size-2 bg-accent rounded-full animate-bounce [animation-delay:-0.3s]" />
                      <span className="size-2 bg-accent rounded-full animate-bounce [animation-delay:-0.15s]" />
                      <span className="size-2 bg-accent rounded-full animate-bounce" />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Quick buttons */}
          <div className="bg-card px-3 pt-2 flex gap-2 flex-wrap border-t">
            {QUICK_BUTTONS.map((b) => (
              <button
                key={b.label}
                onClick={() => send(b.text)}
                disabled={loading}
                className="text-xs bg-accent/15 border border-accent/40 text-primary px-2.5 py-1.5 rounded-full hover:bg-accent/25 transition disabled:opacity-50 font-semibold"
              >
                {b.label}
              </button>
            ))}
          </div>

          {/* Input */}
          <div className="bg-card p-3 flex items-center gap-2">
            <Button
              size="icon"
              variant={listening ? 'destructive' : 'outline'}
              className="size-10 shrink-0"
              onClick={toggleMic}
              aria-label="ميكروفون"
              title={listening ? 'إيقاف الاستماع' : 'تحدث'}
            >
              <Mic className={cn('size-4', listening && 'animate-pulse')} />
            </Button>
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  send(input)
                }
              }}
              placeholder={listening ? 'استمع إليك...' : 'اكتب رسالتك هنا...'}
              disabled={loading}
              className="h-10"
            />
            <Button
              size="icon"
              onClick={() => send(input)}
              disabled={loading || !input.trim()}
              className="size-10 shrink-0 bg-primary"
              aria-label="إرسال"
            >
              {loading ? <Sparkles className="size-4 animate-pulse" /> : <Send className="size-4" />}
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={stopSpeaking}
              className="size-10 shrink-0"
              aria-label="إيقاف الصوت"
              title="إيقاف الصوت"
            >
              <VolumeX className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </>
  )
}
