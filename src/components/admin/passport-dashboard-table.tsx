'use client'

import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusBadge } from '@/components/shared/status-badge'
import { useToast } from '@/hooks/use-toast'
import {
  Search, Loader2, Check, X, Eye, PackageCheck, RotateCcw, FileText,
  Inbox, Clock, Download, ExternalLink, MessageSquare, ChevronLeft,
} from 'lucide-react'

// Passport service IDs — both the active service and the old (inactive) one.
// Old passport requests (on a5a1075d) must still be visible to the passport admin.
const PASSPORT_SERVICE_IDS = [
  'aad74778-28a1-4129-bfdd-288d64ed4e15', // active passport service
  'a5a1075d-f379-4eae-87c8-bd7e23a1200e', // old (inactive) passport service
]

type RequestRow = {
  id: string
  trackingNumber: string
  serviceId: string
  serviceName: string
  status: string
  progress: number
  label: string
  rejectReason: string | null
  currentStep: string
  citizenName: string
  citizenPhone: string
  city: string
  requestType: string
  createdAt: string
  updatedAt: string
}

type RequestDetail = {
  request: {
    id: string
    trackingNumber: string
    serviceName: string
    status: string
    statusLabel: string
    progress: number
    applicantName: string
    phone: string
    notes: string
    requestType: string
    rejectReason: string
    formData: Record<string, unknown>
    createdAt: string
    updatedAt: string
  }
  documents: { id: string; fileName: string; fileUrl: string; fieldKey: string; createdAt: string }[]
  history: { id: string; status: string; statusLabel: string; note: string; createdAt: string }[]
  payments: { id: string; method: string; status: string; amount: number; createdAt: string }[]
}

const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'كل الحالات' },
  { value: 'pending_review', label: 'قيد المراجعة' },
  { value: 'under_review', label: 'تحت المراجعة' },
  { value: 'approved', label: 'مقبولة' },
  { value: 'ready_for_pickup', label: 'جاهزة للاستلام' },
  { value: 'completed', label: 'مكتملة' },
  { value: 'rejected', label: 'مرفوضة' },
  { value: 'needs_correction', label: 'يطلب تعديل' },
]

type ActionPayload =
  | { action: 'start_review' }
  | { action: 'approve' }
  | { action: 'reject'; reason: string }
  | { action: 'ready' }
  | { action: 'complete' }
  | { action: 'return'; reason: string }

type Props = {
  refreshKey?: number
  onMutated?: () => void
}

export function PassportDashboardTable({ refreshKey = 0, onMutated }: Props) {
  const { toast } = useToast()

  const [requests, setRequests] = useState<RequestRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const [rowLoading, setRowLoading] = useState<string | null>(null)

  // Dialogs
  const [rejectTarget, setRejectTarget] = useState<RequestRow | null>(null)
  const [returnTarget, setReturnTarget] = useState<RequestRow | null>(null)
  const [reasonText, setReasonText] = useState('')

  // Detail dialog
  const [detailTarget, setDetailTarget] = useState<RequestRow | null>(null)
  const [detail, setDetail] = useState<RequestDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  const fetchRequests = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      params.set('city', 'all')
      params.set('status', statusFilter)
      params.set('search', search.trim())
      const res = await fetch(`/api/admin/requests?${params.toString()}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل تحميل الطلبات')
      // Filter to passport service only — by exact service_id (both old and new),
      // not by title string (title can be duplicated across services)
      const passportReqs = (data.requests || []).filter((r: RequestRow) =>
        PASSPORT_SERVICE_IDS.includes(r.serviceId)
      )
      setRequests(passportReqs)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [statusFilter, search])

  useEffect(() => {
    fetchRequests()
  }, [fetchRequests, refreshKey])

  async function fetchDetail(requestId: string) {
    setDetailLoading(true)
    setDetail(null)
    try {
      const res = await fetch(`/api/admin/requests/${requestId}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل تحميل التفاصيل')
      setDetail(data)
    } catch (err) {
      toast({ title: 'خطأ', description: (err as Error).message, variant: 'destructive' })
    } finally {
      setDetailLoading(false)
    }
  }

  async function runAction(requestId: string, payload: ActionPayload) {
    setRowLoading(requestId + payload.action)
    try {
      const res = await fetch('/api/admin/requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, ...payload }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل الإجراء')
      toast({ title: 'تم تنفيذ الإجراء بنجاح', description: data.label || '' })
      await fetchRequests()
      onMutated?.()
      // If detail dialog is open for this request, refresh it
      if (detailTarget?.id === requestId) {
        fetchDetail(requestId)
      }
    } catch (err) {
      toast({ title: 'خطأ', description: (err as Error).message, variant: 'destructive' })
    } finally {
      setRowLoading(null)
    }
  }

  function handleRejectSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!rejectTarget) return
    if (!reasonText.trim()) {
      toast({ title: 'السبب مطلوب', variant: 'destructive' })
      return
    }
    runAction(rejectTarget.id, { action: 'reject', reason: reasonText.trim() })
    setRejectTarget(null)
    setReasonText('')
  }

  function handleReturnSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!returnTarget) return
    if (!reasonText.trim()) {
      toast({ title: 'السبب مطلوب', variant: 'destructive' })
      return
    }
    runAction(returnTarget.id, { action: 'return', reason: reasonText.trim() })
    setReturnTarget(null)
    setReasonText('')
  }

  function openDetail(r: RequestRow) {
    setDetailTarget(r)
    fetchDetail(r.id)
  }

  // Get available workflow actions for a given status
  function getActionsForStatus(status: string): { action: ActionPayload['action']; label: string; icon: React.ReactNode; variant: 'default' | 'destructive' | 'outline' }[] {
    const actions: { action: ActionPayload['action']; label: string; icon: React.ReactNode; variant: 'default' | 'destructive' | 'outline' }[] = []
    if (status === 'pending_review') {
      actions.push({ action: 'start_review', label: 'بدء المراجعة', icon: <Eye className="size-3.5" />, variant: 'default' })
    }
    if (status === 'under_review') {
      actions.push({ action: 'approve', label: 'قبول', icon: <Check className="size-3.5" />, variant: 'default' })
      actions.push({ action: 'reject', label: 'رفض', icon: <X className="size-3.5" />, variant: 'destructive' })
    }
    if (status === 'approved') {
      actions.push({ action: 'ready', label: 'جاهز للاستلام', icon: <PackageCheck className="size-3.5" />, variant: 'default' })
    }
    if (status === 'ready_for_pickup') {
      actions.push({ action: 'complete', label: 'تم التسليم', icon: <Check className="size-3.5" />, variant: 'default' })
    }
    // Return for correction is available from any active status
    if (['pending_review', 'under_review', 'approved', 'ready_for_pickup'].includes(status)) {
      actions.push({ action: 'return', label: 'إرجاع للتصحيح', icon: <RotateCcw className="size-3.5" />, variant: 'outline' })
    }
    return actions
  }

  return (
    <Card className="w-full border-border shadow-sm">
      <CardHeader className="border-b bg-secondary/40">
        <CardTitle className="flex items-center gap-2 text-primary">
          <FileText className="size-5 text-accent" />
          طلبات جواز السفر
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3 sm:p-4 space-y-4">
        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
          <div className="relative">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="ابحث بالاسم أو رقم التتبع أو الهاتف..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pr-9 h-10"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-10 w-full">
              <SelectValue placeholder="الحالة" />
            </SelectTrigger>
            <SelectContent>
              {STATUS_FILTER_OPTIONS.map((s) => (
                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-center justify-start sm:justify-end text-xs text-muted-foreground px-1 sm:px-2">
            <span className="bg-secondary rounded-md px-2 py-1">
              {loading ? '...' : `${requests.length} طلب`}
            </span>
          </div>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription className="font-semibold">{error}</AlertDescription>
          </Alert>
        )}

        {/* Mobile: stacked cards */}
        <div className="space-y-3 lg:hidden">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-xl" />)
          ) : requests.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Inbox className="size-10 mx-auto mb-2 opacity-40" />
              <div className="font-semibold">لا توجد طلبات مطابقة</div>
            </div>
          ) : (
            requests.map((r) => (
              <div key={r.id} className="rounded-xl border border-border bg-white p-3 space-y-2.5 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-primary text-sm">{r.citizenName}</div>
                    <div className="text-[11px] text-muted-foreground font-mono mt-0.5">{r.trackingNumber}</div>
                    {r.requestType && <div className="text-[11px] text-muted-foreground">نوع: {r.requestType}</div>}
                  </div>
                  <StatusBadge status={r.status} />
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  <div className="bg-secondary rounded-md px-2 py-1.5">
                    <div className="text-muted-foreground text-[10px]">الهاتف</div>
                    <div className="font-mono text-foreground">{r.citizenPhone || '-'}</div>
                  </div>
                  <div className="bg-secondary rounded-md px-2 py-1.5">
                    <div className="text-muted-foreground text-[10px]">المدينة</div>
                    <div className="font-semibold text-foreground">{r.city}</div>
                  </div>
                </div>
                {r.rejectReason && (
                  <p className="text-xs text-destructive bg-destructive/5 border border-destructive/20 rounded-md p-1.5">
                    السبب: {r.rejectReason}
                  </p>
                )}
                {/* Actions */}
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  <Button size="sm" variant="outline" className="h-8 text-xs bg-white" onClick={() => openDetail(r)}>
                    <Eye className="size-3.5" /> تفاصيل
                  </Button>
                  {getActionsForStatus(r.status).map((a) => (
                    <Button
                      key={a.action}
                      size="sm"
                      variant={a.variant}
                      className="h-8 text-xs"
                      disabled={rowLoading === r.id + a.action}
                      onClick={() => {
                        if (a.action === 'reject') { setRejectTarget(r); setReasonText('') }
                        else if (a.action === 'return') { setReturnTarget(r); setReasonText('') }
                        else runAction(r.id, { action: a.action } as ActionPayload)
                      }}
                    >
                      {rowLoading === r.id + a.action ? <Loader2 className="size-3.5 animate-spin" /> : a.icon}
                      {a.label}
                    </Button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop: scrollable table */}
        <div className="hidden lg:block rounded-lg border border-border bg-white overflow-hidden">
          <Table>
            <TableHeader className="bg-secondary">
              <TableRow className="border-border">
                <TableHead className="font-semibold text-primary">اسم المواطن</TableHead>
                <TableHead className="font-semibold text-primary">رقم التتبع</TableHead>
                <TableHead className="font-semibold text-primary">الهاتف</TableHead>
                <TableHead className="font-semibold text-primary">المدينة</TableHead>
                <TableHead className="font-semibold text-primary">نوع الطلب</TableHead>
                <TableHead className="font-semibold text-primary">الحالة</TableHead>
                <TableHead className="font-semibold text-primary">الإجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={7}><Skeleton className="h-8 w-full" /></TableCell>
                  </TableRow>
                ))
              ) : requests.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                    <Inbox className="size-10 mx-auto mb-2 opacity-40" />
                    <div className="font-semibold">لا توجد طلبات مطابقة</div>
                  </TableCell>
                </TableRow>
              ) : (
                requests.map((r) => (
                  <TableRow key={r.id} className="border-border">
                    <TableCell className="font-semibold text-primary">{r.citizenName}</TableCell>
                    <TableCell className="font-mono text-xs text-accent">{r.trackingNumber}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{r.citizenPhone || '-'}</TableCell>
                    <TableCell className="text-sm">{r.city || '-'}</TableCell>
                    <TableCell className="text-sm">{r.requestType || '-'}</TableCell>
                    <TableCell><StatusBadge status={r.status} /></TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1.5">
                        <Button size="sm" variant="outline" className="h-8 text-xs bg-white" onClick={() => openDetail(r)}>
                          <Eye className="size-3.5" /> تفاصيل
                        </Button>
                        {getActionsForStatus(r.status).map((a) => (
                          <Button
                            key={a.action}
                            size="sm"
                            variant={a.variant}
                            className="h-8 text-xs"
                            disabled={rowLoading === r.id + a.action}
                            onClick={() => {
                              if (a.action === 'reject') { setRejectTarget(r); setReasonText('') }
                              else if (a.action === 'return') { setReturnTarget(r); setReasonText('') }
                              else runAction(r.id, { action: a.action } as ActionPayload)
                            }}
                          >
                            {rowLoading === r.id + a.action ? <Loader2 className="size-3.5 animate-spin" /> : a.icon}
                            {a.label}
                          </Button>
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>

      {/* Reject dialog */}
      <Dialog open={!!rejectTarget} onOpenChange={(v) => !v && setRejectTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <X className="size-5" /> رفض الطلب
            </DialogTitle>
            <DialogDescription>
              اكتب سبب الرفض. سيُرسل إشعار للمواطن برقم التتبع {rejectTarget?.trackingNumber}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRejectSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reject-reason">سبب الرفض (إجباري)</Label>
              <Textarea
                id="reject-reason"
                value={reasonText}
                onChange={(e) => setReasonText(e.target.value)}
                placeholder="مثال: صورة البطاقة غير واضحة، ناقص شهادة ميلاد..."
                rows={4}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRejectTarget(null)}>إلغاء</Button>
              <Button type="submit" variant="destructive"><X className="size-4" /> تأكيد الرفض</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Return for correction dialog */}
      <Dialog open={!!returnTarget} onOpenChange={(v) => !v && setReturnTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-primary">
              <RotateCcw className="size-5 text-accent" /> إرجاع للتصحيح
            </DialogTitle>
            <DialogDescription>
              اكتب سبب الإرجاع. سيُرسل إشعار للمواطن برقم التتبع {returnTarget?.trackingNumber}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleReturnSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="return-reason">سبب الإرجاع (إجباري)</Label>
              <Textarea
                id="return-reason"
                value={reasonText}
                onChange={(e) => setReasonText(e.target.value)}
                placeholder="مثال: الاسم غير مطابق للوثيقة، العنوان ناقص..."
                rows={4}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setReturnTarget(null)}>إلغاء</Button>
              <Button type="submit"><RotateCcw className="size-4" /> تأكيد الإرجاع</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Detail dialog */}
      <Dialog open={!!detailTarget} onOpenChange={(v) => { if (!v) { setDetailTarget(null); setDetail(null) } }}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-primary">
              <FileText className="size-5 text-accent" />
              تفاصيل الطلب {detailTarget?.trackingNumber}
            </DialogTitle>
            <DialogDescription>
              {detailTarget?.citizenName} — {detailTarget?.requestType}
            </DialogDescription>
          </DialogHeader>

          {detailLoading ? (
            <div className="space-y-3 py-4">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : detail ? (
            <div className="space-y-4">
              {/* Status */}
              <div className="flex items-center justify-between bg-secondary rounded-lg p-3">
                <div>
                  <p className="text-xs text-muted-foreground">الحالة الحالية</p>
                  <StatusBadge status={detail.request.status} />
                </div>
                <div className="text-left">
                  <p className="text-xs text-muted-foreground">نسبة الإنجاز</p>
                  <p className="font-bold text-primary">{detail.request.progress}%</p>
                </div>
              </div>

              {/* Reject reason */}
              {detail.request.rejectReason && (
                <Alert variant="destructive">
                  <AlertDescription>
                    <span className="font-bold">سبب الرفض/الإرجاع: </span>
                    {detail.request.rejectReason}
                  </AlertDescription>
                </Alert>
              )}

              {/* Form data */}
              <div className="bg-white border border-border rounded-lg p-3">
                <h3 className="text-sm font-bold text-primary mb-2">بيانات النموذج</h3>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {Object.entries(detail.request.formData).map(([key, value]) => {
                    if (key === 'rejectReason') return null
                    const val = typeof value === 'string' || typeof value === 'number' ? String(value) : ''
                    if (!val) return null
                    return (
                      <div key={key} className="bg-secondary/50 rounded px-2 py-1.5">
                        <span className="text-muted-foreground">{key}: </span>
                        <span className="font-semibold text-foreground">{val}</span>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Documents */}
              <div className="bg-white border border-border rounded-lg p-3">
                <h3 className="text-sm font-bold text-primary mb-2">المستندات المرفقة ({detail.documents.length})</h3>
                {detail.documents.length === 0 ? (
                  <p className="text-xs text-muted-foreground">لا توجد مستندات</p>
                ) : (
                  <div className="space-y-2">
                    {detail.documents.map((doc) => (
                      <div key={doc.id} className="flex items-center justify-between bg-secondary/50 rounded px-2 py-1.5">
                        <span className="text-xs font-mono truncate">{doc.fileName}</span>
                        <div className="flex gap-1 shrink-0">
                          <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer">
                            <Button size="sm" variant="ghost" className="h-7 text-xs">
                              <ExternalLink className="size-3" /> عرض
                            </Button>
                          </a>
                          <a href={doc.fileUrl} download>
                            <Button size="sm" variant="ghost" className="h-7 text-xs">
                              <Download className="size-3" /> تحميل
                            </Button>
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Status history */}
              <div className="bg-white border border-border rounded-lg p-3">
                <h3 className="text-sm font-bold text-primary mb-2">سجل الحالات</h3>
                {detail.history.length === 0 ? (
                  <p className="text-xs text-muted-foreground">لا يوجد سجل</p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {detail.history.map((h) => (
                      <div key={h.id} className="flex items-start gap-2 text-xs border-b border-border pb-1.5 last:border-0">
                        <Clock className="size-3 text-muted-foreground shrink-0 mt-0.5" />
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <StatusBadge status={h.status} />
                            <span className="text-muted-foreground text-[10px]">{new Date(h.createdAt).toLocaleString('ar')}</span>
                          </div>
                          {h.note && <p className="text-muted-foreground mt-0.5">{h.note}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Payments */}
              {detail.payments.length > 0 && (
                <div className="bg-white border border-border rounded-lg p-3">
                  <h3 className="text-sm font-bold text-primary mb-2">المدفوعات</h3>
                  <div className="space-y-1">
                    {detail.payments.map((p) => (
                      <div key={p.id} className="flex items-center justify-between text-xs bg-secondary/50 rounded px-2 py-1.5">
                        <span>{p.method} — {p.status}</span>
                        <span className="text-muted-foreground">{new Date(p.createdAt).toLocaleString('ar')}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Workflow actions in the detail dialog */}
              <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
                {getActionsForStatus(detail.request.status).map((a) => (
                  <Button
                    key={a.action}
                    size="sm"
                    variant={a.variant}
                    disabled={rowLoading === detail.request.id + a.action}
                    onClick={() => {
                      if (a.action === 'reject') { setRejectTarget(detailTarget); setReasonText('') }
                      else if (a.action === 'return') { setReturnTarget(detailTarget); setReasonText('') }
                      else runAction(detail.request.id, { action: a.action } as ActionPayload)
                    }}
                  >
                    {rowLoading === detail.request.id + a.action ? <Loader2 className="size-3.5 animate-spin" /> : a.icon}
                    {a.label}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">فشل تحميل التفاصيل</p>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  )
}
