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
import { CURRENCY } from '@/lib/constants'
import { FileText, MapPin, Trash2, Download, ChevronLeft, Inbox } from 'lucide-react'

type Filter = 'all' | 'reviewing' | 'pending_fingerprint' | 'completed' | 'rejected' | 'drafts'

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'الكل' },
  { value: 'reviewing', label: 'قيد المراجعة' },
  { value: 'pending_fingerprint', label: 'بانتظار البصمة' },
  { value: 'completed', label: 'تم' },
  { value: 'rejected', label: 'مرفوض' },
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
        <h1 className="text-xl font-bold text-primary">طلباتي</h1>
        <span className="text-xs text-muted-foreground">
          {requests.length} طلب
        </span>
      </div>

      <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
        <TabsList className="w-full flex-wrap h-auto py-1 gap-1">
          {FILTERS.map((f) => (
            <TabsTrigger key={f.value} value={f.value} className="text-xs">
              {f.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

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
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">نسبة الإنجاز</span>
                    <span className="font-bold text-primary">{r.progress}%</span>
                  </div>
                  <Progress value={r.progress} className="h-2" />
                </div>

                <div className="flex items-center gap-2 pt-1 flex-wrap">
                  {r.isDraft ? (
                    <>
                      {/* Draft: "أكمل الطلب" + "حذف المسودة", no receipt */}
                      <Button
                        size="sm"
                        className="h-9"
                        onClick={() => {
                          // Navigate to the service form to complete the draft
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
                      {r.status !== 'completed' && r.status !== 'rejected' && (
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

                {r.rejectReason && (
                  <p className="text-xs text-destructive bg-destructive/5 border border-destructive/20 rounded-md p-2">
                    سبب الرفض: {r.rejectReason}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <p className="text-[11px] text-muted-foreground text-center">
        جميع الرسوم بـ {CURRENCY}. الأرقام تؤكد من المكتب.
      </p>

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
