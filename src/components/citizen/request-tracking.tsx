'use client'

import { useEffect, useState, useCallback } from 'react'
import { useAppStore } from '@/store/use-app-store'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { useToast } from '@/hooks/use-toast'
import {
  ArrowRight, MapPin, Send, CheckCircle2, Loader2, CircleDashed,
  MessageSquare, Clock, AlertCircle, RotateCcw,
} from 'lucide-react'

type HistoryEntry = {
  id: string
  status: string
  statusLabel: string
  note: string
  createdAt: string
}

type TrackRequest = {
  id: string
  trackingNumber: string
  serviceName: string
  status: string
  statusLabel: string
  progress: number
  applicantName: string
  requestType: string
  rejectReason: string
  city: string
  createdAt: string
  updatedAt: string
}

type LocalMessage = {
  id: string
  message: string
  fromMe: boolean
  createdAt: string
}

export function RequestTracking() {
  const selectedRequestId = useAppStore((s) => s.selectedRequestId)
  const setCitizenView = useAppStore((s) => s.setCitizenView)
  const selectRequest = useAppStore((s) => s.selectRequest)
  const { toast } = useToast()

  const [request, setRequest] = useState<TrackRequest | null>(null)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [messages, setMessages] = useState<LocalMessage[]>([])
  const [msgText, setMsgText] = useState('')
  const [sending, setSending] = useState(false)

  const fetchRequest = useCallback(async () => {
    setLoading(true)
    try {
      // Use the track API to get the real status + history
      // First get the tracking number from the requests list
      const listRes = await fetch('/api/citizen/requests?status=all', { credentials: 'same-origin' })
      const listData = await listRes.json()
      const found = (listData.requests || []).find((r: { id: string; trackingNumber: string; status: string; serviceName: string; city: string; requestType: string; rejectReason: string | null; progress: number; label: string }) => r.id === selectedRequestId)
      if (!found) {
        setRequest(null)
        return
      }
      // Now fetch the full detail with history via the track API
      const trackRes = await fetch(`/api/citizen/track?number=${encodeURIComponent(found.trackingNumber)}`, { credentials: 'same-origin' })
      const trackData = await trackRes.json()
      if (trackRes.ok && trackData.request) {
        setRequest({
          id: found.id,
          trackingNumber: trackData.request.trackingNumber,
          serviceName: trackData.request.serviceName,
          status: trackData.request.status,
          statusLabel: trackData.request.statusLabel,
          progress: trackData.request.progress,
          applicantName: trackData.request.applicantName,
          requestType: trackData.request.requestType,
          rejectReason: trackData.request.rejectReason,
          city: found.city || 'المكلا',
          createdAt: trackData.request.createdAt,
          updatedAt: trackData.request.updatedAt,
        })
        setHistory(trackData.history || [])
      } else {
        // Fallback to list data
        setRequest({
          id: found.id,
          trackingNumber: found.trackingNumber,
          serviceName: found.serviceName,
          status: found.status,
          statusLabel: found.label || found.currentStep || '',
          progress: found.progress,
          applicantName: found.citizenName || '',
          requestType: found.requestType || '',
          rejectReason: found.rejectReason || '',
          city: found.city || 'المكلا',
          createdAt: found.createdAt,
          updatedAt: found.updatedAt,
        })
      }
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
      if (!res.ok) {
        console.error('sendMessage error:', res.status, data)
        throw new Error(data.error || 'فشل الإرسال')
      }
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
      console.error('sendMessage exception:', e)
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

  const req = request
  const isRejected = req.status === 'rejected'
  const isReturned = req.status === 'needs_correction' || req.status === 'returned_for_correction'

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
              <p className="text-lg font-mono font-bold text-accent">{req.trackingNumber}</p>
            </div>
            <StatusBadge status={req.status} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-primary-foreground/10 rounded-lg p-2.5">
              <p className="text-[11px] opacity-80">الخدمة</p>
              <p className="text-sm font-bold">{req.serviceName}</p>
            </div>
            <div className="bg-primary-foreground/10 rounded-lg p-2.5">
              <p className="text-[11px] opacity-80">المدينة</p>
              <p className="text-sm font-bold flex items-center gap-1">
                <MapPin className="size-3.5 text-accent" /> {req.city}
              </p>
            </div>
          </div>
          {req.requestType && (
            <div className="bg-primary-foreground/10 rounded-lg p-2.5">
              <p className="text-[11px] opacity-80">نوع الطلب</p>
              <p className="text-sm font-bold">{req.requestType}</p>
            </div>
          )}
          <div className="space-y-1 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="opacity-80">نسبة الإنجاز</span>
              <span className="font-bold">{req.progress}%</span>
            </div>
            <Progress value={req.progress} className="h-2 bg-primary-foreground/20 [&>div]:bg-accent" />
            <p className="text-xs opacity-80 pt-1">الحالة: {req.statusLabel}</p>
          </div>
        </CardContent>
      </Card>

      {/* Rejection / return reason */}
      {req.rejectReason && (isRejected || isReturned) && (
        <Alert variant="destructive">
          <AlertTitle className="flex items-center gap-2">
            <AlertCircle className="size-4" />
            {isRejected ? 'تم رفض الطلب' : 'الطلب يحتاج تعديل'}
          </AlertTitle>
          <AlertDescription>{req.rejectReason}</AlertDescription>
          {(isRejected || isReturned) && (
            <Button
              size="sm"
              variant="outline"
              className="mt-2 bg-white"
              onClick={() => {
                selectRequest(req.id)
                setCitizenView('service-form')
              }}
            >
              <RotateCcw className="size-3.5" /> تعديل وإعادة إرسال
            </Button>
          )}
        </Alert>
      )}

      {/* Status history timeline */}
      <Card className="bg-white">
        <CardContent className="p-4 space-y-3">
          <h2 className="text-base font-bold text-primary">سجل حالات الطلب</h2>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">لا يوجد سجل بعد.</p>
          ) : (
            <ol className="relative space-y-3 pr-2">
              {history.map((h, i) => {
                const isLast = i === history.length - 1
                const isCurrent = isLast
                return (
                  <li key={h.id} className="relative pr-8">
                    {!isLast && (
                      <span className="absolute right-[14px] top-7 bottom-[-12px] w-px bg-border" aria-hidden />
                    )}
                    <span className={`absolute right-0 top-0.5 flex items-center justify-center size-7 rounded-full text-xs font-bold border-2 ${
                      isCurrent
                        ? 'bg-accent text-primary border-accent'
                        : 'bg-green-100 text-green-700 border-green-300'
                    }`}>
                      {isCurrent ? <Clock className="size-3.5" /> : <CheckCircle2 className="size-3.5" />}
                    </span>
                    <div className={`rounded-lg p-3 ${isCurrent ? 'bg-accent/10 border border-accent/30' : 'bg-secondary'}`}>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-primary">{h.statusLabel}</p>
                        <span className="text-[10px] text-muted-foreground">{new Date(h.createdAt).toLocaleString('ar')}</span>
                      </div>
                      {h.note && <p className="text-xs text-muted-foreground mt-1">{h.note}</p>}
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </CardContent>
      </Card>

      {/* Messages */}
      <Card className="bg-white">
        <CardContent className="p-4 space-y-3">
          <h3 className="text-sm font-bold text-primary flex items-center gap-2">
            <MessageSquare className="size-4 text-accent" /> تواصل مع الإدارة
          </h3>
          <div className="space-y-2 max-h-64 overflow-y-auto scroll-area pr-1">
            {messages.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">
                لا توجد رسائل بعد. اكتب رسالتك وسيرد عليك الإدارة.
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
              placeholder="اكتب رسالتك للإدارة..."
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
