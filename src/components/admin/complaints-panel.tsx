'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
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
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import {
  Inbox,
  MessageSquareWarning,
  Lightbulb,
  ShieldAlert,
  Lock,
  MapPin,
  Building2,
  Paperclip,
  Check,
  Clock,
  Loader2,
  ListFilter,
} from 'lucide-react'

type ComplaintType = 'complaint' | 'suggestion' | 'extortion'

type ComplaintDTO = {
  id: string
  trackingNumber: string
  type: ComplaintType
  officeName: string | null
  city: string | null
  description: string
  attachmentPath: string | null
  isSecret: boolean
  status: string
  adminResponse: string | null
  citizenName: string
  citizenPhone: string
  createdAt: string
}

const TYPE_LABELS: Record<ComplaintType, string> = {
  complaint: 'شكوى',
  suggestion: 'اقتراح',
  extortion: 'تبليغ عن استغلال',
}

const TYPE_BADGES: Record<ComplaintType, string> = {
  complaint: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  suggestion: 'bg-blue-100 text-blue-800 border-blue-300',
  extortion: 'bg-red-100 text-red-800 border-red-300',
}

const TYPE_ICONS: Record<ComplaintType, typeof MessageSquareWarning> = {
  complaint: MessageSquareWarning,
  suggestion: Lightbulb,
  extortion: ShieldAlert,
}

const COMPLAINT_STATUS_LABELS: Record<string, string> = {
  pending: 'قيد المعالجة',
  in_progress: 'قيد المعالجة',
  resolved: 'تم الحل',
}

const COMPLAINT_STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  in_progress: 'bg-blue-100 text-blue-800 border-blue-300',
  resolved: 'bg-green-100 text-green-800 border-green-300',
}

const TYPE_FILTER_OPTIONS = [
  { value: 'all', label: 'الكل' },
  { value: 'complaint', label: 'شكوى' },
  { value: 'suggestion', label: 'اقتراح' },
  { value: 'extortion', label: 'تبليغ عن استغلال' },
  { value: 'secret', label: 'سري' },
] as const

const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'الكل' },
  { value: 'pending', label: 'قيد المعالجة' },
  { value: 'resolved', label: 'تم حلها' },
] as const

export function ComplaintsPanel() {
  const { toast } = useToast()
  const [complaints, setComplaints] = useState<ComplaintDTO[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [rowLoading, setRowLoading] = useState<string | null>(null)

  // respond dialog
  const [respondTarget, setRespondTarget] = useState<ComplaintDTO | null>(null)
  const [responseText, setResponseText] = useState('')

  const fetchComplaints = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      params.set('type', typeFilter === 'secret' ? 'all' : typeFilter)
      params.set('status', statusFilter)
      const res = await fetch(`/api/admin/complaints?${params.toString()}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل تحميل الشكاوى')
      let list: ComplaintDTO[] = data.complaints || []
      if (typeFilter === 'secret') list = list.filter((c) => c.isSecret)
      setComplaints(list)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [typeFilter, statusFilter])

  useEffect(() => {
    fetchComplaints()
  }, [fetchComplaints])

  async function handleAction(
    complaintId: string,
    action: 'resolve' | 'in_progress' | 'respond',
    response?: string,
  ) {
    setRowLoading(complaintId + action)
    try {
      const res = await fetch('/api/admin/complaints', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ complaintId, action, response }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل تنفيذ الإجراء')
      toast({
        title: 'تم تنفيذ الإجراء بنجاح',
        description:
          action === 'resolve'
            ? 'تم تحديد الشكوى كمحلولة'
            : action === 'in_progress'
              ? 'تم تحويل الشكوى لقيد المعالجة'
              : 'تم إرسال الرد على المواطن',
      })
      if (action === 'respond') {
        setRespondTarget(null)
        setResponseText('')
      }
      await fetchComplaints()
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

  function handleRespondSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!respondTarget) return
    if (!responseText.trim()) {
      toast({ title: 'اكتب الرد', variant: 'destructive' })
      return
    }
    handleAction(respondTarget.id, 'respond', responseText.trim())
  }

  const count = complaints.length

  const totalLabel = useMemo(() => {
    if (loading) return '...'
    return `${count.toLocaleString('ar')} شكوى`
  }, [loading, count])

  return (
    <Card className="w-full border-border shadow-sm rounded-2xl">
      <CardHeader className="border-b bg-secondary/40">
        <CardTitle className="flex items-center gap-2 text-primary">
          <Inbox className="size-5 text-accent" />
          الشكاوى والاقتراحات
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3 sm:p-4 space-y-4">
        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">النوع</Label>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="h-10 w-full">
                <ListFilter className="size-4 text-accent" />
                <SelectValue placeholder="النوع" />
              </SelectTrigger>
              <SelectContent>
                {TYPE_FILTER_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">الحالة</Label>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-10 w-full">
                <ListFilter className="size-4 text-accent" />
                <SelectValue placeholder="الحالة" />
              </SelectTrigger>
              <SelectContent>
                {STATUS_FILTER_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex items-center justify-end text-xs text-muted-foreground px-1">
          <span className="bg-secondary rounded-md px-2 py-1">{totalLabel}</span>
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
              <Skeleton key={i} className="h-40 rounded-xl" />
            ))
          ) : complaints.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Inbox className="size-10 mx-auto mb-2 opacity-40" />
              <div className="font-semibold">لا توجد شكاوى</div>
            </div>
          ) : (
            complaints.map((c) => (
              <ComplaintMobileCard
                key={c.id}
                complaint={c}
                rowLoading={rowLoading}
                onAction={handleAction}
                onRespond={() => {
                  setRespondTarget(c)
                  setResponseText(c.adminResponse || '')
                }}
              />
            ))
          )}
        </div>

        {/* Desktop: table */}
        <div className="hidden lg:block rounded-lg border border-border bg-white overflow-hidden">
          <Table>
            <TableHeader className="bg-secondary">
              <TableRow className="border-border">
                <TableHead className="font-semibold text-primary">رقم الشكوى</TableHead>
                <TableHead className="font-semibold text-primary">النوع</TableHead>
                <TableHead className="font-semibold text-primary">المواطن</TableHead>
                <TableHead className="font-semibold text-primary">المدينة</TableHead>
                <TableHead className="font-semibold text-primary">المكتب</TableHead>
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
              ) : complaints.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                    <Inbox className="size-10 mx-auto mb-2 opacity-40" />
                    <div className="font-semibold">لا توجد شكاوى</div>
                  </TableCell>
                </TableRow>
              ) : (
                complaints.map((c) => (
                  <ComplaintTableRow
                    key={c.id}
                    complaint={c}
                    rowLoading={rowLoading}
                    onAction={handleAction}
                    onRespond={() => {
                      setRespondTarget(c)
                      setResponseText(c.adminResponse || '')
                    }}
                  />
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>

      {/* Respond dialog */}
      <Dialog open={!!respondTarget} onOpenChange={(v) => !v && setRespondTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-primary">
              <MessageSquareWarning className="size-5 text-accent" />
              رد على المواطن
            </DialogTitle>
            <DialogDescription>
              رقم الشكوى:{' '}
              <span className="font-mono font-bold text-accent">
                {respondTarget?.trackingNumber}
              </span>
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRespondSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="response-text">نص الرد</Label>
              <Textarea
                id="response-text"
                value={responseText}
                onChange={(e) => setResponseText(e.target.value)}
                placeholder="اكتب ردك على المواطن هنا..."
                rows={4}
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRespondTarget(null)}
                disabled={rowLoading === respondTarget?.id + 'respond'}
              >
                إلغاء
              </Button>
              <Button
                type="submit"
                disabled={rowLoading === respondTarget?.id + 'respond'}
              >
                {rowLoading === respondTarget?.id + 'respond' ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <MessageSquareWarning className="size-4" />
                )}
                إرسال الرد
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  )
}

function TypeBadge({ type }: { type: ComplaintType }) {
  const Icon = TYPE_ICONS[type] || MessageSquareWarning
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium border whitespace-nowrap',
        TYPE_BADGES[type] || 'bg-gray-100 text-gray-800 border-gray-300',
      )}
    >
      <Icon className="size-3" />
      {TYPE_LABELS[type] || type}
    </span>
  )
}

function StatusBadge({ status }: { status: string }) {
  const label = COMPLAINT_STATUS_LABELS[status] || status
  const color = COMPLAINT_STATUS_COLORS[status] || 'bg-gray-100 text-gray-800 border-gray-300'
  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap',
        color,
      )}
    >
      {label}
    </span>
  )
}

function ComplaintMobileCard({
  complaint,
  rowLoading,
  onAction,
  onRespond,
}: {
  complaint: ComplaintDTO
  rowLoading: string | null
  onAction: (
    complaintId: string,
    action: 'resolve' | 'in_progress' | 'respond',
    response?: string,
  ) => void
  onRespond: () => void
}) {
  const c = complaint
  const shortDesc = c.description.length > 120 ? c.description.slice(0, 120) + '...' : c.description
  return (
    <div className="rounded-xl border border-border bg-white p-3 space-y-2.5 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <TypeBadge type={c.type} />
            {c.isSecret && (
              <Badge className="bg-green-100 text-green-800 border-green-300">
                <Lock className="size-3" /> سري
              </Badge>
            )}
          </div>
          <div className="text-[11px] font-mono font-bold text-accent mt-1.5">
            {c.trackingNumber}
          </div>
        </div>
        <StatusBadge status={c.status} />
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-xs">
        <div className="bg-secondary rounded-md px-2 py-1.5 min-w-0">
          <div className="text-muted-foreground text-[10px]">المواطن</div>
          <div className="font-semibold text-foreground truncate">
            {c.isSecret ? 'مواطن سري' : c.citizenName}
          </div>
        </div>
        <div className="bg-secondary rounded-md px-2 py-1.5 min-w-0">
          <div className="text-muted-foreground text-[10px]">المدينة</div>
          <div className="font-semibold text-foreground truncate flex items-center gap-1">
            <MapPin className="size-3 text-muted-foreground shrink-0" />
            {c.city || '—'}
          </div>
        </div>
        <div className="bg-secondary rounded-md px-2 py-1.5 min-w-0 col-span-2">
          <div className="text-muted-foreground text-[10px]">المكتب</div>
          <div className="font-semibold text-foreground truncate flex items-center gap-1">
            <Building2 className="size-3 text-muted-foreground shrink-0" />
            {c.officeName || '—'}
          </div>
        </div>
      </div>

      <p className="text-xs text-foreground leading-relaxed line-clamp-3">{shortDesc}</p>

      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground flex-wrap">
        <span>{new Date(c.createdAt).toLocaleDateString('ar')}</span>
        {c.attachmentPath && (
          <a
            href={c.attachmentPath}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-primary hover:text-accent font-semibold"
          >
            <Paperclip className="size-3" /> عرض المرفق
          </a>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5 pt-0.5">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => onAction(c.id, 'resolve')}
          disabled={
            rowLoading === c.id + 'resolve' ||
            rowLoading === c.id + 'in_progress' ||
            rowLoading === c.id + 'respond'
          }
          className="h-8 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50"
        >
          {rowLoading === c.id + 'resolve' ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Check className="size-3.5" />
          )}
          تم الحل
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => onAction(c.id, 'in_progress')}
          disabled={
            rowLoading === c.id + 'resolve' ||
            rowLoading === c.id + 'in_progress' ||
            rowLoading === c.id + 'respond'
          }
          className="h-8 text-xs text-blue-700 border-blue-300 hover:bg-blue-50"
        >
          {rowLoading === c.id + 'in_progress' ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Clock className="size-3.5" />
          )}
          قيد المعالجة
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onRespond}
          disabled={
            rowLoading === c.id + 'resolve' ||
            rowLoading === c.id + 'in_progress' ||
            rowLoading === c.id + 'respond'
          }
          className="h-8 text-xs"
        >
          {rowLoading === c.id + 'respond' ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <MessageSquareWarning className="size-3.5" />
          )}
          رد على المواطن
        </Button>
      </div>
    </div>
  )
}

function ComplaintTableRow({
  complaint,
  rowLoading,
  onAction,
  onRespond,
}: {
  complaint: ComplaintDTO
  rowLoading: string | null
  onAction: (
    complaintId: string,
    action: 'resolve' | 'in_progress' | 'respond',
    response?: string,
  ) => void
  onRespond: () => void
}) {
  const c = complaint
  return (
    <TableRow className="border-border">
      <TableCell className="font-mono text-xs font-bold text-accent whitespace-nowrap">
        {c.trackingNumber}
      </TableCell>
      <TableCell>
        <TypeBadge type={c.type} />
      </TableCell>
      <TableCell className="text-sm font-semibold text-primary">
        {c.isSecret ? (
          <span className="inline-flex items-center gap-1 text-green-700">
            <Lock className="size-3" /> مواطن سري
          </span>
        ) : (
          c.citizenName
        )}
      </TableCell>
      <TableCell className="text-sm">{c.city || '—'}</TableCell>
      <TableCell className="text-sm max-w-[180px] truncate">{c.officeName || '—'}</TableCell>
      <TableCell>
        <StatusBadge status={c.status} />
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onAction(c.id, 'resolve')}
            disabled={
              rowLoading === c.id + 'resolve' ||
              rowLoading === c.id + 'in_progress' ||
              rowLoading === c.id + 'respond'
            }
            className="h-8 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50"
          >
            {rowLoading === c.id + 'resolve' ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Check className="size-3.5" />
            )}
            تم الحل
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onAction(c.id, 'in_progress')}
            disabled={
              rowLoading === c.id + 'resolve' ||
              rowLoading === c.id + 'in_progress' ||
              rowLoading === c.id + 'respond'
            }
            className="h-8 text-xs text-blue-700 border-blue-300 hover:bg-blue-50"
          >
            {rowLoading === c.id + 'in_progress' ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Clock className="size-3.5" />
            )}
            قيد المعالجة
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={onRespond}
            disabled={
              rowLoading === c.id + 'resolve' ||
              rowLoading === c.id + 'in_progress' ||
              rowLoading === c.id + 'respond'
            }
            className="h-8 text-xs"
          >
            {rowLoading === c.id + 'respond' ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <MessageSquareWarning className="size-3.5" />
            )}
            رد على المواطن
          </Button>
        </div>
      </TableCell>
    </TableRow>
  )
}
