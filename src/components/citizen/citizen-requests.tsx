'use client'

import { useEffect, useState, useCallback } from 'react'
import { useAppStore } from '@/store/use-app-store'
import type { RequestDTO } from '@/lib/types'
import { StatusBadge } from '@/components/shared/status-badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useToast } from '@/hooks/use-toast'
import {
  FileText, MapPin, Trash2, Download, ChevronLeft, Inbox, Search,
  Clock, AlertCircle, Edit, RotateCcw, Loader2,
} from 'lucide-react'

type Filter = 'all' | 'pending_review' | 'under_review' | 'approved' | 'ready_for_pickup' | 'completed' | 'rejected' | 'needs_correction' | 'drafts'

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'الكل' },
  { value: 'pending_review', label: 'قيد المراجعة' },
  { value: 'under_review', label: 'تحت المراجعة' },
  { value: 'approved', label: 'مقبولة' },
  { value: 'ready_for_pickup', label: 'جاهزة' },
  { value: 'completed', label: 'مكتملة' },
  { value: 'rejected', label: 'مرفوضة' },
  { value: 'needs_correction', label: 'يطلب تعديل' },
  { value: 'drafts', label: 'مسودات' },
]

export function CitizenRequests() {
  const selectRequest = useAppStore((s) => s.selectRequest)
  const setCitizenView = useAppStore((s) => s.setCitizenView)
  const selectService = useAppStore((s) => s.selectService)
  const { toast } = useToast()

  const [filter, setFilter] = useState<Filter>('all')
  const [requests, setRequests] = useState<RequestDTO[]>([])
  const [loading, setLoading] = useState(true)
  const [cancelId, setCancelId] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)

  // Track-by-number state
  const [trackInput, setTrackInput] = useState('')
  const [tracking, setTracking] = useState(false)
  const [trackResult, setTrackResult] = useState<{
    request: { trackingNumber: string; serviceName: string; status: string; statusLabel: string; progress: number; requestType: string; rejectReason: string; createdAt: string; updatedAt: string }
    history: { id: string; status: string; statusLabel: string; note: string; createdAt: string }[]
  } | null>(null)
  const [trackError, setTrackError] = useState('')

  const fetchRequests = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/citizen/requests?status=${filter}`)
      const data = await res.json()
      setRequests(data.requests || [])
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [filter])

  useEffect(() => {
    fetchRequests()
  }, [fetchRequests])

  async function confirmCancel() {
    if (!cancelId) return
    setCancelling(true)
    try {
      const res = await fetch('/api/citizen/requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: cancelId, action: 'cancel' }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل الإلغاء')
      toast({ title: 'تم إلغاء الطلب', description: 'لم يعد الطلب نشطاً.' })
      setCancelId(null)
      fetchRequests()
    } catch (e) {
      toast({ title: 'خطأ', description: (e as Error).message, variant: 'destructive' })
    } finally {
      setCancelling(false)
    }
  }

  async function handleTrack(e: React.FormEvent) {
    e.preventDefault()
    if (!trackInput.trim()) return
    setTracking(true)
    setTrackError('')
    setTrackResult(null)
    try {
      const res = await fetch(`/api/citizen/track?number=${encodeURIComponent(trackInput.trim())}`, { credentials: 'same-origin' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'لم يتم العثور على الطلب')
      setTrackResult(data)
    } catch (e) {
      setTrackError((e as Error).message)
    } finally {
      setTracking(false)
    }
  }

  function downloadReceipt(r: RequestDTO) {
    const lines = [
      'حكومي - Hukoomi',
      '------------------',
      `رقم التتبع: ${r.trackingNumber}`,
      `الخدمة: ${r.serviceName}`,
      `المدينة: ${r.city}`,
      `الحالة: ${r.status}`,
      `التقدم: ${r.progress}%`,
      `الخطوة الحالية: ${r.currentStep}`,
      `تاريخ الإنشاء: ${new Date(r.createdAt).toLocaleString('ar')}`,
      '',
      'هذا السند للتوثيق فقط، وليس بديلاً عن',
      'الوثيقة الرسمية التي تصدر من المكتب.',
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `receipt-${r.trackingNumber}.txt`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    toast({ title: 'تم تنزيل الإيصال' })
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-primary">معاملاتي</h1>
        <span className="text-xs text-muted-foreground">
          {requests.length} طلب
        </span>
      </div>

      {/* Track by number */}
      <Card className="bg-white">
        <CardContent className="p-4 space-y-3">
          <h2 className="text-sm font-bold text-primary flex items-center gap-2">
            <Search className="size-4 text-accent" /> تتبع برقم الطلب
          </h2>
          <form onSubmit={handleTrack} className="flex gap-2">
            <Input
              value={trackInput}
              onChange={(e) => setTrackInput(e.target.value)}
              placeholder="APP-2026-XXXX"
              className="h-11 font-mono"
            />
            <Button type="submit" disabled={tracking} className="h-11 shrink-0">
              {tracking ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
              تتبع
            </Button>
          </form>
          {trackError && (
            <p className="text-xs text-destructive flex items-center gap-1">
              <AlertCircle className="size-3.5" /> {trackError}
            </p>
          )}
          {trackResult && (
            <div className="bg-secondary rounded-xl p-3 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono font-bold text-accent">{trackResult.request.trackingNumber}</p>
                  <p className="text-xs text-muted-foreground">{trackResult.request.serviceName}</p>
                </div>
                <StatusBadge status={trackResult.request.status} />
              </div>
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">نسبة الإنجاز</span>
                  <span className="font-bold text-primary">{trackResult.request.progress}%</span>
                </div>
                <Progress value={trackResult.request.progress} className="h-2" />
              </div>
              {trackResult.request.rejectReason && (
                <p className="text-xs text-destructive bg-destructive/5 border border-destructive/20 rounded-md p-2">
                  السبب: {trackResult.request.rejectReason}
                </p>
              )}
              {/* History timeline */}
              <div className="pt-2 border-t border-border">
                <p className="text-xs font-bold text-primary mb-2">سجل الحالات</p>
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {trackResult.history.map((h) => (
                    <div key={h.id} className="flex items-start gap-2 text-xs">
                      <Clock className="size-3 text-muted-foreground shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <span className="font-semibold">{h.statusLabel}</span>
                        {h.note && <span className="text-muted-foreground"> — {h.note}</span>}
                        <span className="text-muted-foreground block text-[10px]">{new Date(h.createdAt).toLocaleString('ar')}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Filter tabs */}
      <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
        <TabsList className="w-full flex-wrap h-auto py-1 gap-1">
          {FILTERS.map((f) => (
            <TabsTrigger key={f.value} value={f.value} className="text-xs">
              {f.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {/* Requests list */}
      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      ) : requests.length === 0 ? (
        <Card className="bg-white">
          <CardContent className="p-8 flex flex-col items-center text-center gap-3">
            <span className="flex items-center justify-center size-16 rounded-full bg-secondary">
              <Inbox className="size-8 text-muted-foreground" />
            </span>
            <p className="font-bold text-primary">لا توجد طلبات</p>
            <p className="text-sm text-muted-foreground">
              لم نجد طلبات في هذه الفئة. ابدأ طلباً جديداً من الرئيسية.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {requests.map((r) => (
            <Card key={r.id} className="bg-white">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-primary leading-tight">{r.serviceName}</p>
                    <p className="text-xs font-mono font-bold text-accent mt-1">{r.trackingNumber}</p>
                  </div>
                  <StatusBadge status={r.status} />
                </div>

                <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="size-3.5" /> {r.city}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <FileText className="size-3.5" /> {r.currentStep}
                  </span>
                  {r.requestType && (
                    <span className="inline-flex items-center gap-1 bg-secondary rounded px-1.5 py-0.5">
                      نوع: {r.requestType}
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">نسبة الإنجاز</span>
                    <span className="font-bold text-primary">{r.progress}%</span>
                  </div>
                  <Progress value={r.progress} className="h-2" />
                </div>

                {/* Rejection / return reason */}
                {r.rejectReason && (
                  <div className="text-xs text-destructive bg-destructive/5 border border-destructive/20 rounded-md p-2 space-y-1">
                    <p className="font-bold flex items-center gap-1">
                      <AlertCircle className="size-3.5" />
                      {r.status === 'rejected' ? 'سبب الرفض' : 'سبب التعديل المطلوب'}:
                    </p>
                    <p>{r.rejectReason}</p>
                  </div>
                )}

                {/* Action buttons */}
                <div className="flex items-center gap-2 pt-1 flex-wrap">
                  {r.isDraft ? (
                    <>
                      <Button
                        size="sm"
                        className="h-9"
                        onClick={() => {
                          if (r.serviceCode) selectService(r.serviceCode)
                          setCitizenView('service-form')
                        }}
                      >
                        أكمل الطلب
                        <ChevronLeft className="size-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-9 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => setCancelId(r.id)}
                      >
                        <Trash2 className="size-3.5" /> حذف المسودة
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        size="sm"
                        className="h-9"
                        onClick={() => selectRequest(r.id)}
                      >
                        تتبع
                        <ChevronLeft className="size-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-9 bg-white"
                        onClick={() => downloadReceipt(r)}
                      >
                        <Download className="size-3.5" /> الإيصال
                      </Button>
                      {/* Edit & resubmit for rejected / needs_correction */}
                      {(r.status === 'rejected' || r.status === 'needs_correction' || r.status === 'returned_for_correction') && (
                        <Button
                          size="sm"
                          variant="default"
                          className="h-9 bg-accent text-primary hover:bg-accent/90"
                          onClick={() => {
                            selectRequest(r.id)
                            setCitizenView('service-form')
                          }}
                        >
                          <Edit className="size-3.5" /> تعديل وإعادة إرسال
                        </Button>
                      )}
                      {r.status !== 'completed' && r.status !== 'rejected' && r.status !== 'needs_correction' && r.status !== 'returned_for_correction' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-9 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => setCancelId(r.id)}
                        >
                          <Trash2 className="size-3.5" /> إلغاء
                        </Button>
                      )}
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <AlertDialog open={!!cancelId} onOpenChange={(o) => !o && setCancelId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>تأكيد إلغاء الطلب</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من إلغاء هذا الطلب؟ لا يمكن التراجع عن هذه العملية.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelling}>تراجع</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmCancel}
              disabled={cancelling}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              تأكيد الإلغاء
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
