'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { useAppStore } from '@/store/use-app-store'
import { useToast } from '@/hooks/use-toast'
import {
  Send, Mic, Volume2, VolumeX, Plus, History, Trash2, ArrowRight, X, Check,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'

type Msg = { role: 'assistant' | 'user'; content: string; id: string }
type ChatSummary = { id: string; title: string; updatedAt: string; preview: string }

const QUICK_BUTTONS = [
  { label: 'شيك على أوراقي', text: 'شيك على أوراقي' },
  { label: 'جدد جوازي', text: 'جدد جوازي' },
  { label: 'جدد بطاقتي', text: 'جدد بطاقتي' },
  { label: 'عندي مخالفة', text: 'عندي مخالفة' },
]

type SpeechRecognitionEvent = { results: { 0: { 0: { transcript: string } } } }
type SpeechRecognitionLike = {
  lang: string; continuous: boolean; interimResults: boolean
  start: () => void; stop: () => void
  onresult: ((e: SpeechRecognitionEvent) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
}

const GUEST_SESSION_KEY = 'hukoomi_guest_session'
function getGuestSession(): string {
  if (typeof window === 'undefined') return ''
  let s = localStorage.getItem(GUEST_SESSION_KEY)
  if (!s) {
    s = `GUEST-2026-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
    localStorage.setItem(GUEST_SESSION_KEY, s)
  }
  return s
}

const WELCOME = (name?: string, proactive?: string) => ({
  id: 'welcome',
  role: 'assistant' as const,
  content: proactive
    ? proactive
    : name
      ? `هلا يا ${name.split(' ')[0]}، أنا حكومي، مساعدك الشخصي. اش تبي تنجز اليوم؟`
      : `هلا، أنا حكومي، مساعدك الشخصي. اش تبي تنجز اليوم؟ جواز، بطاقة، محل، ضرائب، أو شكوى؟`,
})

export function AssistantPage() {
  const user = useAppStore((s) => s.user)
  const requireAuth = useAppStore((s) => s.requireAuth)
  const setCitizenView = useAppStore((s) => s.setCitizenView)
  const { toast } = useToast()

  const [messages, setMessages] = useState<Msg[]>([WELCOME(user?.name)])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [typing, setTyping] = useState(false) // 3-dot indicator
  const [autoSpeak, setAutoSpeak] = useState(false)
  const [listening, setListening] = useState(false)
  const [voiceSupported, setVoiceSupported] = useState(true)

  const [chatId, setChatId] = useState<string | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [chats, setChats] = useState<ChatSummary[]>([])

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const msgIdRef = useRef(0)
  const guestSession = useRef<string>('')

  // Initialize guest session
  useEffect(() => {
    if (!user) guestSession.current = getGuestSession()
  }, [user])

  // Detect voice support
  useEffect(() => {
    if (typeof window === 'undefined') return
    const SR = (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition
      || (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    const synth = window.speechSynthesis
    if (!SR && !synth) setVoiceSupported(false)
  }, [])

  // Auto-load most recent chat on mount + proactive summary for logged-in users
  useEffect(() => {
    if (user === undefined) return // still loading
    let active = true
    const loadLatest = async () => {
      try {
        const headers: Record<string, string> = {}
        if (!user) headers['x-guest-session'] = guestSession.current

        // For logged-in users: fetch proactive summary (Golden Rule 3)
        let proactiveMsg: string | undefined
        if (user) {
          try {
            const trackRes = await fetch('/api/assistant/track-request')
            if (trackRes.ok) {
              const trackData = await trackRes.json()
              if (trackData.proactive) proactiveMsg = trackData.proactive
            }
          } catch {
            // ignore - fall back to welcome
          }
        }

        const res = await fetch('/api/assistant/chats', { headers })
        const data = await res.json()
        if (!active) return
        const list = data.chats || []
        if (list.length > 0) {
          // Load the most recent chat
          const latest = list[0]
          const chatRes = await fetch(`/api/assistant/chat?chatId=${latest.id}`, { headers })
          const chatData = await chatRes.json()
          if (!active) return
          if (chatData.chat && chatData.chat.messages.length > 0) {
            setChatId(chatData.chat.id)
            setMessages(chatData.chat.messages.map((m: { id: string; role: string; content: string }) => ({
              id: m.id, role: m.role as 'assistant' | 'user', content: m.content,
            })))
          } else if (proactiveMsg) {
            // No messages in chat but have proactive summary - show it as welcome
            setMessages([WELCOME(user?.name, proactiveMsg)])
          }
        } else if (proactiveMsg) {
          // No chats at all - show proactive summary as welcome
          setMessages([WELCOME(user?.name, proactiveMsg)])
        }
      } catch {
        // fall back to welcome
      }
    }
    loadLatest()
    return () => { active = false }
  }, [user])

  // Auto-scroll
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, loading, typing])

  const speak = useCallback((text: string) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return
    try {
      window.speechSynthesis.cancel()
      const utter = new SpeechSynthesisUtterance(text)
      utter.lang = 'ar-SA'; utter.rate = 0.95; utter.pitch = 1
      const voices = window.speechSynthesis.getVoices()
      const arVoice = voices.find((v) => v.lang.startsWith('ar'))
      if (arVoice) utter.voice = arVoice
      window.speechSynthesis.speak(utter)
    } catch { /* silent */ }
  }, [])

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel()
  }, [])

  const getHeaders = useCallback(() => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (!user) headers['x-guest-session'] = guestSession.current
    return headers
  }, [user])

  const send = useCallback(async (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || loading) return

    const userMsg: Msg = { id: `u${msgIdRef.current++}`, role: 'user', content: trimmed }
    const newHistory = [...messages, userMsg]
    setMessages(newHistory)
    setInput('')
    setLoading(true)
    setTyping(true) // show 3-dot indicator

    // Simulate typing delay (1 second) then send
    await new Promise((r) => setTimeout(r, 1000))

    try {
      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          message: trimmed,
          chatId,
          history: newHistory.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        }),
      })
      const data = await res.json()
      const reply = data.reply || 'عذراً، ما قدرت أفهم. اكتب طلبك مرة ثانية.'
      if (data.chatId && data.chatId !== chatId) setChatId(data.chatId)
      setTyping(false)
      const aMsg: Msg = { id: `a${msgIdRef.current++}`, role: 'assistant', content: reply }
      setMessages((prev) => [...prev, aMsg])
      if (autoSpeak) speak(reply)
    } catch {
      setTyping(false)
      const aMsg: Msg = {
        id: `a${msgIdRef.current++}`, role: 'assistant',
        content: 'صار خطأ بسيط، حاول مرة ثانية. الكتابة شغالة.',
      }
      setMessages((prev) => [...prev, aMsg])
    } finally {
      setLoading(false)
    }
  }, [messages, loading, autoSpeak, speak, chatId, getHeaders])

  // Mic toggle
  const toggleMic = useCallback(() => {
    if (typeof window === 'undefined') return
    const SR = (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition
      || (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike }).webkitSpeechRecognition
    if (!SR) {
      toast({ title: 'متصفحك لا يدعم الصوت', description: 'يمكنك استخدام الكتابة' })
      return
    }
    if (listening) { recognitionRef.current?.stop(); setListening(false); return }
    try {
      const rec = new SR()
      rec.lang = 'ar-SA'; rec.continuous = false; rec.interimResults = false
      rec.onresult = (e: SpeechRecognitionEvent) => {
        const transcript = e.results[0][0].transcript
        setInput(transcript); setListening(false)
        setTimeout(() => send(transcript), 200)
      }
      rec.onerror = () => { setListening(false); toast({ title: 'ما قدرت أسمعك', description: 'حاول مرة ثانية أو اكتب' }) }
      rec.onend = () => setListening(false)
      rec.start(); setListening(true); recognitionRef.current = rec
    } catch {
      setListening(false); toast({ title: 'متصفحك لا يدعم الصوت', description: 'يمكنك استخدام الكتابة' })
    }
  }, [listening, send, toast])

  // Load chat history list
  const loadChats = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/assistant/chats', { headers: getHeaders() })
      const data = await res.json()
      setChats(data.chats || [])
    } catch { /* silent */ } finally { setLoading(false) }
  }, [getHeaders])

  // Open a past chat
  const openChat = useCallback(async (id: string) => {
    try {
      const res = await fetch(`/api/assistant/chat?chatId=${id}`, { headers: getHeaders() })
      const data = await res.json()
      if (data.chat) {
        setChatId(data.chat.id)
        setMessages(data.chat.messages.map((m: { id: string; role: string; content: string }) => ({
          id: m.id, role: m.role as 'assistant' | 'user', content: m.content,
        })))
        setShowHistory(false)
      }
    } catch { toast({ title: 'تعذر فتح المحادثة', variant: 'destructive' }) }
  }, [getHeaders, toast])

  // New chat
  const newChat = useCallback(() => {
    setChatId(null)
    setMessages([WELCOME(user?.name)])
    setShowHistory(false)
  }, [user])

  // Delete current chat
  const deleteChat = useCallback(async () => {
    if (!chatId) { newChat(); return }
    if (!confirm('متأكد من مسح هذه المحادثة؟ راح تنحذف نهائياً.')) return
    try {
      await fetch(`/api/assistant/chat?chatId=${chatId}`, { method: 'DELETE', headers: getHeaders() })
      toast({ title: 'تم مسح المحادثة ✓' })
      newChat()
    } catch { toast({ title: 'تعذر المسح', variant: 'destructive' }) }
  }, [chatId, newChat, toast, getHeaders])

  return (
    <div className="flex flex-col h-[calc(100vh-56px)] slide-up">
      {/* Header */}
      <div className="bg-primary text-primary-foreground px-4 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <Avatar className="size-10 border-2 border-accent">
            <AvatarFallback className="bg-accent text-primary font-extrabold text-lg" style={{ fontFamily: 'var(--font-amiri), serif' }}>
              ح
            </AvatarFallback>
          </Avatar>
          <div>
            <div className="font-bold leading-tight">حكومي</div>
            <div className="text-xs text-green-300 flex items-center gap-1">
              <span className="size-2 rounded-full bg-green-400 inline-block animate-pulse" /> متصل الآن
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1 text-xs">
            <Volume2 className="size-3.5 text-accent" />
            <Switch checked={autoSpeak} onCheckedChange={(v) => { setAutoSpeak(v); if (!v) stopSpeaking() }} aria-label="تشغيل الصوت التلقائي" />
          </div>
          <Button size="sm" variant="ghost" onClick={() => { setShowHistory((v) => !v); if (!showHistory) loadChats() }} className="h-8 text-xs gap-1 text-primary-foreground hover:bg-primary-foreground/10">
            <History className="size-4" /> محادثاتي
          </Button>
          <Button size="sm" variant="ghost" onClick={newChat} className="h-8 text-xs gap-1 text-primary-foreground hover:bg-primary-foreground/10">
            <Plus className="size-4" /> جديدة
          </Button>
        </div>
      </div>

      {/* Guest / registered status banner */}
      <div className={cn('px-4 py-1.5 text-center text-xs shrink-0', user ? 'bg-green-50 text-primary' : 'bg-yellow-50 text-yellow-800')}>
        {user ? 'محادثاتك محفوظة في حسابك' : 'انت تتكلم كضيف - سجل عشان نحفظ دردشتك'}
      </div>

      {/* Voice not supported */}
      {!voiceSupported && (
        <div className="bg-yellow-50 border-b border-yellow-200 px-3 py-1.5 text-xs text-yellow-800 text-center shrink-0">
          متصفحك لا يدعم الصوت، يمكنك استخدام الكتابة
        </div>
      )}

      {/* History panel */}
      {showHistory && (
        <div className="border-b border-border bg-white max-h-[35%] overflow-y-auto scroll-area shrink-0">
          <div className="flex items-center justify-between p-2 border-b border-border">
            <span className="text-sm font-bold text-primary">محادثاتي السابقة</span>
            <Button size="sm" variant="ghost" onClick={() => setShowHistory(false)} className="h-7 text-xs">
              <X className="size-4" /> إغلاق
            </Button>
          </div>
          {loading ? (
            <div className="p-4 text-center text-sm text-muted-foreground">جاري التحميل...</div>
          ) : chats.length === 0 ? (
            <div className="p-4 text-center text-sm text-muted-foreground">لا توجد محادثات سابقة</div>
          ) : (
            chats.map((c) => (
              <button key={c.id} onClick={() => openChat(c.id)} className="w-full text-right p-3 border-b border-border hover:bg-secondary transition flex items-center justify-between gap-2">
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
        <div className="space-y-3 max-w-3xl mx-auto">
          {messages.map((m) => (
            <div key={m.id} className={cn('flex bubble-in', m.role === 'user' ? 'justify-start' : 'justify-end')}>
              <div className={cn(
                'max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm shadow-sm relative',
                m.role === 'user'
                  ? 'bg-primary text-primary-foreground rounded-bl-sm'
                  : 'bg-white text-foreground border border-border rounded-br-sm',
              )}>
                <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                {m.role === 'assistant' && m.id !== 'welcome' && (
                  <button onClick={() => speak(m.content)} className="absolute -bottom-2 -left-2 size-7 rounded-full bg-accent text-primary shadow flex items-center justify-center hover:scale-110 transition" aria-label="استمع">
                    <Volume2 className="size-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
          {/* Typing indicator (3 dots) */}
          {typing && (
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
      <div className="bg-white px-3 pt-2 flex gap-2 flex-wrap border-t shrink-0">
        {QUICK_BUTTONS.map((b) => (
          <button key={b.label} onClick={() => send(b.text)} disabled={loading || typing} className="text-xs bg-primary/10 border border-primary/20 text-primary px-2.5 py-1.5 rounded-full hover:bg-primary/20 transition disabled:opacity-50 font-semibold">
            {b.label}
          </button>
        ))}
        {chatId && (
          <button onClick={deleteChat} className="text-xs bg-red-50 border border-red-200 text-red-700 px-2.5 py-1.5 rounded-full hover:bg-red-100 transition font-semibold mr-auto">
            <Trash2 className="size-3 inline" /> مسح
          </button>
        )}
      </div>

      {/* Input */}
      <div className="bg-white p-3 flex items-center gap-2 shrink-0">
        <Button
          size="icon" variant={listening ? 'destructive' : 'outline'}
          className={cn('size-11 shrink-0', listening && 'animate-pulse')}
          onClick={toggleMic} aria-label="ميكروفون" title={listening ? 'إيقاف الاستماع' : 'تحدث'}
        >
          <Mic className="size-5" />
        </Button>
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input) } }}
          placeholder={listening ? 'استمع إليك...' : 'اكتب رسالتك هنا...'}
          disabled={loading || typing}
          className="h-11 text-base"
        />
        <Button
          size="icon" onClick={() => send(input)} disabled={loading || typing || !input.trim()}
          className="size-11 shrink-0 bg-primary" aria-label="إرسال"
        >
          <Send className="size-5" />
        </Button>
        <Button size="icon" variant="ghost" onClick={stopSpeaking} className="size-11 shrink-0" aria-label="إيقاف الصوت" title="إيقاف الصوت">
          <VolumeX className="size-5" />
        </Button>
      </div>
    </div>
  )
}
