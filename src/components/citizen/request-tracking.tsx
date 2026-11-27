'use client'

import { useEffect, useState, useCallback } from 'react'
import { useAppStore } from '@/store/use-app-store'
import type { RequestDTO } from '@/lib/types'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { useToast } from '@/hooks/use-toast'
import {
  ArrowRight, MapPin, CreditCard, Send, CheckCircle2, Loader2, CircleDashed,
  MessageSquare, Home, User,
} from 'lucide-react'

type LocalMessage = {
  id: string
  message: string
  fromMe: boolean
  createdAt: string
}

function StepStatus({ status }: { status: 'done' | 'in_progress' | 'pending' }) {
  if (status === 'done') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 bg-green-100 border border-green-300 rounded-full px-2 py-0.5">
        <CheckCircle2 className="size-3.5" /> تم
      </span>
    )
  }
  if (status === 'in_progress') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-yellow-700 bg-yellow-100 border border-yellow-300 rounded-full px-2 py-0.5">
        <Loader2 className="size-3.5 animate-spin" /> جاري
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground bg-muted border border-border rounded-full px-2 py-0.5">
      <CircleDashed className="size-3.5" /> بانتظارك
    </span>
  )
}

export function RequestTracking() {
  const selectedRequestId = useAppStore((s) => s.selectedRequestId)
  const setCitizenView = useAppStore((s) => s.setCitizenView)
  const { toast } = useToast()

  const [request, setRequest] = useState<RequestDTO | null>(null)
  const [loading, setLoading] = useState(true)
  const [messages, setMessages] = useState<LocalMessage[]>([])
  const [msgText, setMsgText] = useState('')
  const [sending, setSending] = useState(false)

  const fetchRequest = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/citizen/requests?status=all')
      const data = await res.json()
      const found = (data.requests || []).find((r: RequestDTO) => r.id === selectedRequestId)
      setRequest(found || null)
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [selectedRequestId])

  useEffect(() => {
    fetchRequest()
  }, [fetchRequest])

  async function sendMessage() {
    if (!request || !msgText.trim()) return
    setSending(true)
    try {
      const res = await fetch('/api/citizen/requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: request.id, action: 'message', message: msgText.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل الإرسال')
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          message: msgText.trim(),
          fromMe: true,
          createdAt: new Date().toISOString(),
        },
      ])
      setMsgText('')
      toast({ title: 'تم إرسال رسالتك', description: 'سيتم الرد عليك قريباً.' })
    } catch (e) {
      toast({ title: 'خطأ', description: (e as Error).message, variant: 'destructive' })
    } finally {
      setSending(false)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-4 space-y-3">
        <Skeleton className="h-9 w-24" />
        <Skeleton className="h-40 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
    )
  }

  if (!request) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 text-center space-y-3">
        <Button variant="ghost" onClick={() => setCitizenView('requests')} className="mb-2">
          <ArrowRight className="size-4" /> رجوع
        </Button>
        <p className="text-muted-foreground">الطلب غير موجود.</p>
      </div>
    )
  }

  const req = request // non-null alias for TypeScript
  const needsPayment =
    (req.status === 'pending_payment_confirm' ||
      req.currentStep?.includes('دفع') ||
      req.currentStep?.includes('الرسوم')) && !req.paymentConfirmed

  const onlineSteps = req.steps.filter((s) => s.phase === 'online')
  const inPersonSteps = req.steps.filter((s) => s.phase === 'in_person')

  function renderSteps(steps: typeof req.steps, startIndex: number) {
    return (
      <ol className="relative space-y-3 pr-2">
        {steps.map((step, i) => (
          <li key={step.id} className="relative pr-8">
            {i < steps.length - 1 && (
              <span className="absolute right-[14px] top-7 bottom-[-12px] w-px bg-border" aria-hidden />
            )}
            <span className="absolute right-0 top-0.5 flex items-center justify-center size-7 rounded-full bg-primary text-primary-foreground text-xs font-bold border-2 border-accent">
              {startIndex + i + 1}
            </span>
            <div className="bg-secondary rounded-lg p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-primary">{step.title}</p>
                <StepStatus status={step.status} />
              </div>
            </div>
          </li>
        ))}
      </ol>
    )
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-4 space-y-4">
      <Button variant="ghost" onClick={() => setCitizenView('requests')} className="h-9 -mr-2">
        <ArrowRight className="size-4" /> رجوع لطلباتي
      </Button>

      {/* Header */}
      <Card className="bg-primary text-primary-foreground border-accent/30 shadow-md">
        <CardContent className="p-5 space-y-3">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div>
              <p className="text-xs opacity-80">رقم التتبع</p>
              <p className="text-lg font-mono font-bold text-accent">{request.trackingNumber}</p>
            </div>
            <StatusBadge status={request.status} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-primary-foreground/10 rounded-lg p-2.5">
              <p className="text-[11px] opacity-80">الخدمة</p>
              <p className="text-sm font-bold">{request.serviceName}</p>
            </div>
            <div className="bg-primary-foreground/10 rounded-lg p-2.5">
              <p className="text-[11px] opacity-80">المدينة</p>
              <p className="text-sm font-bold flex items-center gap-1">
                <MapPin className="size-3.5 text-accent" /> {request.city}
              </p>
            </div>
          </div>
          <div className="space-y-1 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="opacity-80">نسبة الإنجاز</span>
              <span className="font-bold">{request.progress}%</span>
            </div>
            <Progress value={request.progress} className="h-2 bg-primary-foreground/20 [&>div]:bg-accent" />
            <p className="text-xs opacity-80 pt-1">الخطوة الحالية: {request.currentStep}</p>
          </div>
        </CardContent>
      </Card>

      {request.rejectReason && (
        <Alert variant="destructive">
          <AlertTitle>تم رفض الطلب</AlertTitle>
          <AlertDescription>{request.rejectReason}</AlertDescription>
        </Alert>
      )}

      {/* Payment CTA */}
      {needsPayment && (
        <Card className="bg-accent/10 border-accent/40">
          <CardContent className="p-4 flex items-center gap-3">
            <span className="flex items-center justify-center size-12 rounded-xl bg-accent/20 shrink-0">
              <CreditCard className="size-6 text-accent" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-sm text-primary">بانتظار الدفع</p>
              <p className="text-xs text-muted-foreground">ادفع الرسوم لتأكيد طلبك ومتابعة الإجراء.</p>
            </div>
            <Button size="sm" onClick={() => setCitizenView('payment')} className="h-9 shrink-0">
              ادفع الآن
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Timeline */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-primary">مراحل الطلب</h2>

        {onlineSteps.length > 0 && (
          <Card className="bg-white">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center gap-2">
                <span className="flex items-center justify-center size-7 rounded-lg bg-green-100 text-green-700">
                  <Home className="size-4" />
                </span>
                <h3 className="text-sm font-bold text-primary">من البيت (أونلاين)</h3>
              </div>
              {renderSteps(onlineSteps, 0)}
            </CardContent>
          </Card>
        )}

        {inPersonSteps.length > 0 && (
          <Card className="bg-white">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center gap-2">
                <span className="flex items-center justify-center size-7 rounded-lg bg-yellow-100 text-yellow-700">
                  <User className="size-4" />
                </span>
                <h3 className="text-sm font-bold text-primary">من المكتب (حضور)</h3>
              </div>
              {renderSteps(inPersonSteps, onlineSteps.length)}
            </CardContent>
          </Card>
        )}
      </section>

      {/* Messages */}
      <Card className="bg-white">
        <CardContent className="p-4 space-y-3">
          <h3 className="text-sm font-bold text-primary flex items-center gap-2">
            <MessageSquare className="size-4 text-accent" /> تواصل مع الأدمن
          </h3>
          <div className="space-y-2 max-h-64 overflow-y-auto scroll-area pr-1">
            {messages.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">
                لا توجد رسائل بعد. اكتب رسالتك وسيرد عليك الأدمن.
              </p>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`max-w-[80%] rounded-lg px-3 py-2 text-sm bubble-in ${
                    m.fromMe
                      ? 'bg-primary text-primary-foreground mr-auto'
                      : 'bg-secondary text-foreground ml-auto'
                  }`}
                >
                  <p>{m.message}</p>
                  <p className="text-[10px] opacity-70 mt-1">
                    {new Date(m.createdAt).toLocaleString('ar')}
                  </p>
                </div>
              ))
            )}
          </div>
          <div className="space-y-2">
            <Textarea
              value={msgText}
              onChange={(e) => setMsgText(e.target.value)}
              placeholder="اكتب رسالتك للأدمن..."
              className="min-h-20"
            />
            <Button
              onClick={sendMessage}
              disabled={sending || !msgText.trim()}
              className="w-full h-11"
            >
              {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              إرسال الرسالة
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
