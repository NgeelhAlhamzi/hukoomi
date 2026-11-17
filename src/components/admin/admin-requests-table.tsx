'use client'

import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { StatusBadge } from '@/components/shared/status-badge'
import { useAppStore } from '@/store/use-app-store'
import { useToast } from '@/hooks/use-toast'
import { STATUS_LABELS } from '@/lib/constants'
import type { RequestDTO } from '@/lib/types'
import {
  Search,
  Loader2,
  Check,
  X,
  Fingerprint,
  PackageCheck,
  CreditCard,
  MessageSquare,
  Inbox,
  ListFilter,
  FileText,
} from 'lucide-react'

type ActionPayload =
  | { action: 'accept' }
  | { action: 'reject'; rejectReason: string }
  | { action: 'fingerprint_done' }
  | { action: 'ready' }
  | { action: 'printed' }
  | { action: 'complete' }
  | { action: 'confirm_payment' }
  | { action: 'message'; message: string }

type Props = {
  title?: string
  fixedServiceCode?: string
  /** Parent passes a refresh counter; when it changes we refetch */
  refreshKey?: number
  /** Called after successful mutation so parent dashboards can refetch stats */
  onMutated?: () => void
}

const SERVICE_OPTIONS = [
  { code: 'PASSPORT', name: 'جواز السفر' },
  { code: 'ID-CARD', name: 'البطاقة الشخصية' },
  { code: 'LICENSE', name: 'رخصة القيادة' },
  { code: 'BUSINESS', name: 'السجل التجاري' },
  { code: 'TRAFFIC', name: 'مخالفات مرور' },
]

export function AdminRequestsTable({ title, fixedServiceCode, refreshKey = 0, onMutated }: Props) {
  const city = useAppStore((s) => s.city)
  const { toast } = useToast()

  const [requests, setRequests] = useState<RequestDTO[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [serviceFilter, setServiceFilter] = useState<string>(fixedServiceCode || 'all')

  // per-row action loading
  const [rowLoading, setRowLoading] = useState<string | null>(null)

  // dialogs
  const [rejectTarget, setRejectTarget] = useState<RequestDTO | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [messageTarget, setMessageTarget] = useState<RequestDTO | null>(null)
  const [messageText, setMessageText] = useState('')

  const fetchRequests = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      params.set('city', city || 'all')
      params.set('status', statusFilter)
      params.set('search', search.trim())
      if (fixedServiceCode) {
        params.set('serviceCode', fixedServiceCode)
      } else if (serviceFilter !== 'all') {
        params.set('serviceCode', serviceFilter)
      }
      const res = await fetch(`/api/admin/requests?${params.toString()}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل تحميل الطلبات')
      setRequests(data.requests || [])
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [city, statusFilter, search, serviceFilter, fixedServiceCode])

  useEffect(() => {
    fetchRequests()
  }, [fetchRequests, refreshKey])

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
      toast({
        title: 'تم تنفيذ الإجراء بنجاح',
        description: actionSuccessLabel(payload.action),
      })
      await fetchRequests()
      onMutated?.()
    } catch (err) {
      toast({
        title: 'خطأ',
        description: (err as Error).message,
        variant: 'destructive',
      })
    } finally {
      setRowLoading(null)
    }
  }

  function handleRejectSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!rejectTarget) return
    runAction(rejectTarget.id, { action: 'reject', rejectReason: rejectReason.trim() || 'ناقص أوراق' })
    setRejectTarget(null)
    setRejectReason('')
  }

  function handleMessageSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!messageTarget) return
    if (!messageText.trim()) return
    runAction(messageTarget.id, { action: 'message', message: messageText.trim() })
    setMessageTarget(null)
    setMessageText('')
  }

  const showServiceFilter = !fixedServiceCode

  return (
    <Card className="w-full border-border shadow-sm">
      <CardHeader className="border-b bg-secondary/40">
        <CardTitle className="flex items-center gap-2 text-primary">
          <FileText className="size-5 text-accent" />
          {title || 'الطلبات'}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3 sm:p-4 space-y-4">
        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
          <div className="relative">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="ابحث بالاسم أو رقم التتبع..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pr-9 h-10"
            />
          </div>
          {showServiceFilter && (
            <Select value={serviceFilter} onValueChange={setServiceFilter}>
              <SelectTrigger className="h-10 w-full">
                <ListFilter className="size-4 text-accent" />
                <SelectValue placeholder="الخدمة" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">كل الخدمات</SelectItem>
                {SERVICE_OPTIONS.map((s) => (
                  <SelectItem key={s.code} value={s.code}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-10 w-full">
              <ListFilter className="size-4 text-accent" />
              <SelectValue placeholder="الحالة" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل الحالات</SelectItem>
              {Object.entries(STATUS_LABELS).map(([code, label]) => (
                <SelectItem key={code} value={code}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-center justify-start sm:justify-end text-xs text-muted-foreground px-1 sm:px-2">
            <span className="bg-secondary rounded-md px-2 py-1">
              {loading ? '...' : `${requests.length} طلب`}
            </span>
          </div>
        </div>

        {/* Error */}
        {error && (
          <Alert variant="destructive">
            <AlertDescription className="font-semibold">{error}</AlertDescription>
          </Alert>
        )}

        {/* Mobile: stacked cards */}
        <div className="space-y-3 lg:hidden">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-32 rounded-xl" />
            ))
          ) : requests.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Inbox className="size-10 mx-auto mb-2 opacity-40" />
              <div className="font-semibold">لا توجد طلبات مطابقة</div>
            </div>
          ) : (
            requests.map((r) => (
              <RequestMobileCard
                key={r.id}
                request={r}
                onAction={runAction}
                rowLoading={rowLoading}
                onReject={() => { setRejectTarget(r); setRejectReason('') }}
                onMessage={() => { setMessageTarget(r); setMessageText('') }}
              />
            ))
          )}
        </div>

        {/* Desktop: scrollable table */}
        <div className="hidden lg:block rounded-lg border border-border bg-white overflow-hidden">
          <Table>
            <TableHeader className="bg-secondary">
              <TableRow className="border-border">
                <TableHead className="font-semibold text-primary">اسم المواطن</TableHead>
                <TableHead className="font-semibold text-primary">رقم الهوية</TableHead>
                <TableHead className="font-semibold text-primary">المدينة</TableHead>
                <TableHead className="font-semibold text-primary">الخدمة</TableHead>
                <TableHead className="font-semibold text-primary">الخطوة الحالية</TableHead>
                <TableHead className="font-semibold text-primary">الحالة</TableHead>
                <TableHead className="font-semibold text-primary">الإجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={7}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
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
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {r.citizenIdNumber || '-'}
                    </TableCell>
                    <TableCell>{r.city}</TableCell>
                    <TableCell className="text-sm">{r.serviceName}</TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[180px] truncate">
                      {r.currentStep}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={r.status} />
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1.5">
                        {r.status === 'reviewing' && (
                          <>
                            <ActionButton
                              loading={rowLoading === r.id + 'accept'}
                              onClick={() => runAction(r.id, { action: 'accept' })}
                              variant="default"
                              icon={<Check className="size-3.5" />}
                              label="قبول"
                            />
                            <ActionButton
                              loading={rowLoading === r.id + 'reject'}
                              onClick={() => {
                                setRejectTarget(r)
                                setRejectReason('')
                              }}
                              variant="destructive"
                              icon={<X className="size-3.5" />}
                              label="رفض"
                            />
                          </>
                        )}
                        {r.status === 'pending_fingerprint' && (
                          <ActionButton
                            loading={rowLoading === r.id + 'fingerprint_done'}
                            onClick={() => runAction(r.id, { action: 'fingerprint_done' })}
                            variant="default"
                            icon={<Fingerprint className="size-3.5" />}
                            label="تمت البصمة"
                          />
                        )}
                        {r.status === 'ready_for_pickup' && (
                          <ActionButton
                            loading={rowLoading === r.id + 'printed'}
                            onClick={() => runAction(r.id, { action: 'printed' })}
                            variant="default"
                            icon={<PackageCheck className="size-3.5" />}
                            label="تم الإصدار"
                          />
                        )}
                        {r.status === 'pending_payment_confirm' && (
                          <ActionButton
                            loading={rowLoading === r.id + 'confirm_payment'}
                            onClick={() => runAction(r.id, { action: 'confirm_payment' })}
                            variant="default"
                            icon={<CreditCard className="size-3.5" />}
                            label="تأكيد الدفع"
                          />
                        )}
                        <ActionButton
                          loading={rowLoading === r.id + 'message'}
                          onClick={() => {
                            setMessageTarget(r)
                            setMessageText('')
                          }}
                          variant="outline"
                          icon={<MessageSquare className="size-3.5" />}
                          label="رسالة"
                        />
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
              <X className="size-5" />
              رفض الطلب
            </DialogTitle>
            <DialogDescription>
              اكتب سبب الرفض. سيُرسل إشعار للمواطن برقم التتبع {rejectTarget?.trackingNumber}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRejectSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reject-reason">سبب الرفض</Label>
              <Textarea
                id="reject-reason"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="مثال: صورة البطاقة غير واضحة، ناقص شهادة ميلاد..."
                rows={4}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRejectTarget(null)}>
                إلغاء
              </Button>
              <Button type="submit" variant="destructive">
                <X className="size-4" /> تأكيد الرفض
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Message dialog */}
      <Dialog open={!!messageTarget} onOpenChange={(v) => !v && setMessageTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-primary">
              <MessageSquare className="size-5 text-accent" />
              رسالة للمواطن
            </DialogTitle>
            <DialogDescription>
              رسالتك ستصل إلى {messageTarget?.citizenName} (رقم التتبع: {messageTarget?.trackingNumber}).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleMessageSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="msg-text">نص الرسالة</Label>
              <Textarea
                id="msg-text"
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="اكتب رسالتك هنا..."
                rows={4}
                required
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setMessageTarget(null)}>
                إلغاء
              </Button>
              <Button type="submit">
                <MessageSquare className="size-4" /> إرسال
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  )
}

function RequestMobileCard({
  request,
  onAction,
  rowLoading,
  onReject,
  onMessage,
}: {
  request: RequestDTO
  onAction: (id: string, payload: ActionPayload) => void
  rowLoading: string | null
  onReject: () => void
  onMessage: () => void
}) {
  const r = request
  return (
    <div className="rounded-xl border border-border bg-white p-3 space-y-2.5 shadow-sm">
      {/* Header row: name + status */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-bold text-primary text-sm leading-tight">{r.citizenName}</div>
          <div className="text-[11px] text-muted-foreground font-mono mt-0.5">{r.trackingNumber}</div>
        </div>
        <StatusBadge status={r.status} />
      </div>

      {/* Info grid */}
      <div className="grid grid-cols-2 gap-1.5 text-xs">
        <div className="bg-secondary rounded-md px-2 py-1.5">
          <div className="text-muted-foreground text-[10px]">الخدمة</div>
          <div className="font-semibold text-foreground truncate">{r.serviceName}</div>
        </div>
        <div className="bg-secondary rounded-md px-2 py-1.5">
          <div className="text-muted-foreground text-[10px]">المدينة</div>
          <div className="font-semibold text-foreground">{r.city}</div>
        </div>
        <div className="bg-secondary rounded-md px-2 py-1.5">
          <div className="text-muted-foreground text-[10px]">رقم الهوية</div>
          <div className="font-mono text-foreground truncate">{r.citizenIdNumber || '-'}</div>
        </div>
        <div className="bg-secondary rounded-md px-2 py-1.5">
          <div className="text-muted-foreground text-[10px]">الخطوة الحالية</div>
          <div className="font-semibold text-foreground truncate">{r.currentStep}</div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
        <div
          className="h-full bg-primary rounded-full transition-all"
          style={{ width: `${r.progress}%` }}
        />
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-1.5 pt-0.5">
        {r.status === 'reviewing' && (
          <>
            <ActionButton
              loading={rowLoading === r.id + 'accept'}
              onClick={() => onAction(r.id, { action: 'accept' })}
              variant="default"
              icon={<Check className="size-3.5" />}
              label="قبول"
            />
            <ActionButton
              loading={rowLoading === r.id + 'reject'}
              onClick={onReject}
              variant="destructive"
              icon={<X className="size-3.5" />}
              label="رفض"
            />
          </>
        )}
        {r.status === 'pending_fingerprint' && (
          <ActionButton
            loading={rowLoading === r.id + 'fingerprint_done'}
            onClick={() => onAction(r.id, { action: 'fingerprint_done' })}
            variant="default"
            icon={<Fingerprint className="size-3.5" />}
            label="تمت البصمة"
          />
        )}
        {r.status === 'ready_for_pickup' && (
          <ActionButton
            loading={rowLoading === r.id + 'printed'}
            onClick={() => onAction(r.id, { action: 'printed' })}
            variant="default"
            icon={<PackageCheck className="size-3.5" />}
            label="تم الإصدار"
          />
        )}
        {r.status === 'pending_payment_confirm' && (
          <ActionButton
            loading={rowLoading === r.id + 'confirm_payment'}
            onClick={() => onAction(r.id, { action: 'confirm_payment' })}
            variant="default"
            icon={<CreditCard className="size-3.5" />}
            label="تأكيد الدفع"
          />
        )}
        <ActionButton
          loading={rowLoading === r.id + 'message'}
          onClick={onMessage}
          variant="outline"
          icon={<MessageSquare className="size-3.5" />}
          label="رسالة"
        />
      </div>
    </div>
  )
}

function ActionButton({
  loading,
  onClick,
  variant,
  icon,
  label,
}: {
  loading: boolean
  onClick: () => void
  variant: 'default' | 'destructive' | 'outline'
  icon: React.ReactNode
  label: string
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant={variant}
      onClick={onClick}
      disabled={loading}
      className="h-8 text-xs"
    >
      {loading ? <Loader2 className="size-3.5 animate-spin" /> : icon}
      {label}
    </Button>
  )
}

function actionSuccessLabel(action: ActionPayload['action']): string {
  switch (action) {
    case 'accept':
      return 'تم قبول الطلب'
    case 'reject':
      return 'تم رفض الطلب'
    case 'fingerprint_done':
      return 'تم تسجيل البصمة'
    case 'ready':
      return 'تم تجهيز الطلب'
    case 'printed':
      return 'تم الإصدار'
    case 'complete':
      return 'تم إكمال الطلب'
    case 'confirm_payment':
      return 'تم تأكيد الدفع'
    case 'message':
      return 'تم إرسال الرسالة'
    default:
      return 'تم'
  }
}
