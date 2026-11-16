'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { useAppStore } from '@/store/use-app-store'
import { useToast } from '@/hooks/use-toast'
import {
  MessageCircle, X, Send, Mic, Volume2, VolumeX, Sparkles,
} from 'lucide-react'
import { cn } from '@/lib/utils'

type Msg = { role: 'assistant' | 'user'; content: string; id: number }

const QUICK_BUTTONS = [
  { label: 'اشتي اقطع جواز', text: 'اشتي اقطع جواز' },
  { label: 'اشتي بطاقة', text: 'اشتي بطاقة' },
  { label: 'اشتي افتح محل', text: 'اشتي افتح محل' },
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

export function HukoomiAssistant() {
  const user = useAppStore((s) => s.user)
  const { toast } = useToast()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Msg[]>([
    {
      id: 0,
      role: 'assistant',
      content: user ? `أهلاً ${user.name.split(' ')[0]}! أنا المساعد حكومي. اضغط على أحد الأزرار فوق أو اكتب طلبك. اقدر اساعدك في: جواز، بطاقة، رخصة، سجل تجاري، مخالفات.` : 'أهلاً! أنا المساعد حكومي.',
    },
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [autoSpeak, setAutoSpeak] = useState(false)
  const [listening, setListening] = useState(false)
  const [voiceSupported, setVoiceSupported] = useState(true)

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const msgIdRef = useRef(1)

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
      // try to find an arabic voice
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
    const userMsg: Msg = { id: msgIdRef.current++, role: 'user', content: trimmed }
    const newHistory = [...messages, userMsg]
    setMessages(newHistory)
    setInput('')
    setLoading(true)
    try {
      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: newHistory.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        }),
      })
      const data = await res.json()
      const reply = data.reply || 'عذراً، ما قدرت أفهم. اكتب طلبك مرة ثانية.'
      const aMsg: Msg = { id: msgIdRef.current++, role: 'assistant', content: reply }
      setMessages((prev) => [...prev, aMsg])
      if (autoSpeak) speak(reply)
    } catch {
      const aMsg: Msg = {
        id: msgIdRef.current++,
        role: 'assistant',
        content: 'صار خطأ بسيط، حاول مرة ثانية. الكتابة شغالة.',
      }
      setMessages((prev) => [...prev, aMsg])
    } finally {
      setLoading(false)
    }
  }, [messages, loading, autoSpeak, speak])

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
        // auto-send after recognition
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

  if (!user) return null

  return (
    <>
      {/* Floating button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-24 left-4 z-40 bg-primary text-primary-foreground rounded-full shadow-xl hukoomi-pulse hover:scale-105 transition px-5 h-14 flex items-center gap-2 font-bold text-white"
          aria-label="افتح المساعد حكومي"
        >
          <Sparkles className="size-5 text-accent" />
          <span>حكومي ؟</span>
        </button>
      )}

      {/* Chat window */}
      {open && (
        <div className="fixed bottom-0 left-0 sm:bottom-5 sm:left-5 z-50 w-full sm:w-[400px] h-full sm:h-[600px] sm:max-h-[85vh] bg-card shadow-2xl flex flex-col sm:rounded-2xl border-2 border-accent/40 overflow-hidden">
          {/* Header */}
          <div className="bg-primary text-primary-foreground px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Avatar className="size-9 border-2 border-accent">
                <AvatarFallback className="bg-accent text-primary font-bold">
                  <Sparkles className="size-4" />
                </AvatarFallback>
              </Avatar>
              <div>
                <div className="font-bold leading-tight">المساعد حكومي</div>
                <div className="text-xs text-accent">مساعدك في الخدمات الحكومية</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs">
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

          {/* Voice not supported notice */}
          {!voiceSupported && (
            <div className="bg-yellow-50 border-b border-yellow-200 px-3 py-2 text-xs text-yellow-800 text-center">
              متصفحك لا يدعم الصوت، يمكنك استخدام الكتابة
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
                    {m.role === 'assistant' && (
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
              {loading ? <MessageCircle className="size-4 animate-pulse" /> : <Send className="size-4" />}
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
