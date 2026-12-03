'use client'

import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { useAppStore } from '@/store/use-app-store'
import { useToast } from '@/hooks/use-toast'
import {
  Search, Loader2, Check, X, Eye, Plus, Car, Store, Receipt, MessageSquare,
  Inbox, Clock, Coins,
} from 'lucide-react'

const CITIES = ['all', 'المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين'] as const

type ServiceType = 'traffic_fine' | 'business' | 'tax' | 'complaint'

type Props = {
  serviceType: ServiceType
  title: string
  icon: React.ReactNode
}

type Row = {
  id: string
  trackingNumber: string
  status: string
  formData: Record<string, unknown>
  notes: string
  createdAt: string
  applicantName: string
  phone: string
}

export function NewServicePanel({ serviceType, title, icon }: Props) {
  const city = useAppStore((s) => s.city)
  const { toast } = useToast()

  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [cityFilter, setCityFilter] = useState<string>(city || 'all')
  const [refreshKey, setRefreshKey] = useState(0)
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  // Dialog state
  const [detailRow, setDetailRow] = useState<Row | null>(null)
  const [rejectTarget, setRejectTarget] = useState<Row | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [approveTarget, setApproveTarget] = useState<Row | null>(null)
  const [registrationNumber, setRegistrationNumber] = useState('')
  const [appointmentDate, setAppointmentDate] = useState('')
  const [complaintStatus, setComplaintStatus] = useState('')
  const [complaintNote, setComplaintNote] = useState('')
  const [addFineOpen, setAddFineOpen] = useState(false)
  const [fineForm, setFineForm] = useState({
    plateNumber: '', nationalId: '', violationType: '', violationDate: '',
    location: '', city: 'المكلا', amountYer: '',
  })

  const apiBase = serviceType === 'traffic_fine' ? '/api/traffic-fines'
    : serviceType === 'business' ? '/api/business-reg'
    : serviceType === 'tax' ? '/api/tax-pay'
    : '/api/complaints'

  const fetchRows = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(apiBase)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل التحميل')
      // Extract rows from response (different key per service)
      const list = data.fines || data.requests || data.payments || data.complaints || []
      setRows(list.map((r: Record<string, unknown>) => ({
        id: r.id as string,
        trackingNumber: r.trackingNumber as string,
        status: r.status as string,
        formData: r as Record<string, unknown>,
        notes: (r.adminNote as string) || '',
        createdAt: r.createdAt as string,
        applicantName: (r.ownerName as string) || (r.taxpayerName as string) || (r.tradeName as string) || '',
        phone: '',
      })))
    } catch (err) {
      setError((err as Error).message)
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [apiBase])

  useEffect(() => {
    fetchRows()
  }, [fetchRows, refreshKey])

  // Filter by city
  let filteredRows = rows
  if (cityFilter !== 'all') {
    filteredRows = rows.filter(r => {
      const rowCity = (r.formData.city as string) || (r.formData.city as string) || ''
      return rowCity === cityFilter
    })
  }
  // Filter by search
  if (search.trim()) {
    const s = search.trim().toLowerCase()
    filteredRows = filteredRows.filter(r =>
      r.trackingNumber.toLowerCase().includes(s) ||
      (r.applicantName || '').toLowerCase().includes(s) ||
      (r.formData.plateNumber as string || '').toLowerCase().includes(s) ||
      (r.formData.tradeName as string || '').toLowerCase().includes(s) ||
      (r.formData.taxNumber as string || '').toLowerCase().includes(s) ||
      (r.formData.title as string || '').toLowerCase().includes(s)
    )
  }

  async function runAction(rowId: string, action: string, extra?: Record<string, unknown>) {
    setActionLoading(rowId + action)
    try {
      const body: Record<string, unknown> = { ...extra }
      // Determine the right ID field and endpoint
      if (serviceType === 'traffic_fine') {
        body.fineId = rowId
        body.action = action
      } else if (serviceType === 'business') {
        body.requestId = rowId
        body.action = action
      } else if (serviceType === 'tax') {
        body.paymentId = rowId
        body.action = action
      } else if (serviceType === 'complaint') {
        body.complaintId = rowId
      }

      const res = await fetch(apiBase, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل الإجراء')
      toast({ title: 'تم تنفيذ الإجراء بنجاح' })
      setRefreshKey(n => n + 1)
      setDetailRow(null)
      setRejectTarget(null)
      setApproveTarget(null)
    } catch (err) {
      toast({ title: 'خطأ', description: (err as Error).message, variant: 'destructive' })
    } finally {
      setActionLoading(null)
    }
  }

  async function handleAddFine(e: React.FormEvent) {
    e.preventDefault()
    setActionLoading('add-fine')
    try {
      const res = await fetch('/api/traffic-fines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...fineForm,
          amountYer: parseInt(fineForm.amountYer) || 0,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل')
      toast({ title: 'تم إنشاء المخالفة', description: data.trackingNumber })
      setAddFineOpen(false)
      setFineForm({ plateNumber: '', nationalId: '', violationType: '', violationDate: '', location: '', city: 'المكلا', amountYer: '' })
      setRefreshKey(n => n + 1)
    } catch (err) {
      toast({ title: 'خطأ', description: (err as Error).message, variant: 'destructive' })
    } finally {
      setActionLoading(null)
    }
  }

  function getRowDisplay(r: Row) {
    if (serviceType === 'traffic_fine') {
      return {
        primary: r.formData.plateNumber as string || '—',
        secondary: `${r.formData.violationType || 'مخالفة'} — ${r.formData.city || ''}`,
        amount: r.formData.amountYer as number || 0,
        statusLabel: r.status === 'paid' ? 'مدفوعة' : 'غير مدفوعة',
      }
    }
    if (serviceType === 'business') {
      return {
        primary: r.formData.tradeName as string || '—',
        secondary: `${r.formData.businessType || ''} — ${r.formData.activity || ''} — ${r.formData.city || ''}`,
        amount: 0,
        statusLabel: r.status === 'approved' ? 'مقبول' : r.status === 'rejected' ? 'مرفوض' : r.status === 'needs_correction' ? 'يطلب تعديل' : 'قيد المراجعة',
      }
    }
    if (serviceType === 'tax') {
      return {
        primary: r.formData.taxNumber as string || '—',
        secondary: `ضريبة ${r.formData.taxType || ''} — ${r.formData.taxYear || ''} — ${r.formData.city || ''}`,
        amount: r.formData.amountDueYer as number || 0,
        statusLabel: r.status === 'paid' ? 'مدفوعة' : 'معلقة',
      }
    }
    // complaint
    return {
      primary: r.formData.title as string || '—',
      secondary: `${r.formData.complaintType || ''} — ${r.formData.department || ''} — ${r.formData.city || ''}`,
      amount: 0,
      statusLabel: r.status === 'resolved' ? 'تم الحل' : r.status === 'in_progress' ? 'قيد المعالجة' : 'جديدة',
    }
  }

  function getStatusColor(status: string) {
    if (['paid', 'approved', 'resolved', 'completed'].includes(status)) return 'bg-green-100 text-green-800 border-green-300'
    if (['rejected'].includes(status)) return 'bg-red-100 text-red-800 border-red-300'
    if (['needs_correction'].includes(status)) return 'bg-orange-100 text-orange-800 border-orange-300'
    if (['in_progress', 'under_review'].includes(status)) return 'bg-blue-100 text-blue-800 border-blue-300'
    return 'bg-yellow-100 text-yellow-800 border-yellow-300'
  }

  return (
    <Card className="w-full border-border shadow-sm">
      <CardHeader className="border-b bg-secondary/40 flex flex-row items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2 text-primary">
          {icon}
          {title}
        </CardTitle>
        {serviceType === 'traffic_fine' && (
          <Button size="sm" onClick={() => setAddFineOpen(true)}>
            <Plus className="size-4" /> مخالفة جديدة
          </Button>
        )}
      </CardHeader>
      <CardContent className="p-3 sm:p-4 space-y-4">
        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="relative">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="ابحث بالاسم أو الرقم..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pr-9 h-10"
            />
          </div>
          <Select value={cityFilter} onValueChange={setCityFilter}>
            <SelectTrigger className="h-10 w-full">
              <SelectValue placeholder="المدينة" />
            </SelectTrigger>
            <SelectContent>
              {CITIES.map(c => <SelectItem key={c} value={c}>{c === 'all' ? 'كل المدن' : c}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="flex items-center text-xs text-muted-foreground px-2">
            <span className="bg-secondary rounded-md px-2 py-1">
              {loading ? '...' : `${filteredRows.length} طلب`}
            </span>
          </div>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription className="font-semibold">{error}</AlertDescription>
          </Alert>
        )}

        {/* List */}
        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2].map(i => <Skeleton key={i} className="h-20 rounded-xl" />)}
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground">
            <Inbox className="size-10 mx-auto mb-2 opacity-40" />
            <div className="font-semibold">لا توجد طلبات</div>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredRows.map(r => {
              const disp = getRowDisplay(r)
              return (
                <div key={r.id} className="rounded-xl border border-border bg-white p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-primary truncate">{disp.primary}</p>
                      <p className="text-xs text-muted-foreground truncate">{disp.secondary}</p>
                      <p className="text-xs font-mono text-accent mt-0.5">{r.trackingNumber}</p>
                    </div>
                    <Badge className={getStatusColor(r.status)}>{disp.statusLabel}</Badge>
                  </div>
                  {disp.amount > 0 && (
                    <p className="text-sm font-bold text-primary">{disp.amount.toLocaleString('ar')} ريال</p>
                  )}
                  {r.notes && (
                    <p className="text-xs bg-blue-50 border border-blue-200 rounded p-1.5 text-blue-700">{r.notes}</p>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    <Button size="sm" variant="outline" className="h-8 text-xs bg-white" onClick={() => setDetailRow(r)}>
                      <Eye className="size-3.5" /> تفاصيل
                    </Button>
                    {/* Service-specific actions */}
                    {serviceType === 'traffic_fine' && r.status === 'unpaid' && (
                      <Button size="sm" className="h-8 text-xs" disabled={actionLoading === r.id + 'confirm'}
                        onClick={() => runAction(r.id, 'confirm')}>
                        {actionLoading === r.id + 'confirm' ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
                        تأكيد السداد
                      </Button>
                    )}
                    {serviceType === 'business' && r.status === 'pending_review' && (
                      <>
                        <Button size="sm" className="h-8 text-xs" disabled={actionLoading === r.id + 'approve'}
                          onClick={() => { setApproveTarget(r); setRegistrationNumber(''); setAppointmentDate('') }}>
                          <Check className="size-3.5" /> قبول
                        </Button>
                        <Button size="sm" variant="destructive" className="h-8 text-xs" disabled={actionLoading === r.id + 'reject'}
                          onClick={() => { setRejectTarget(r); setRejectReason('') }}>
                          <X className="size-3.5" /> رفض
                        </Button>
                      </>
                    )}
                    {serviceType === 'tax' && r.status === 'pending' && (
                      <Button size="sm" className="h-8 text-xs" disabled={actionLoading === r.id + 'confirm'}
                        onClick={() => runAction(r.id, 'confirm')}>
                        {actionLoading === r.id + 'confirm' ? <Loader2 className="size-3.5 animate-spin" /> : <Coins className="size-3.5" />}
                        تأكيد السداد
                      </Button>
                    )}
                    {serviceType === 'complaint' && r.status !== 'resolved' && (
                      <Select value="" onValueChange={(v) => runAction(r.id, '', { complaintId: r.id, status: v, adminNote: r.notes })}>
                        <SelectTrigger className="h-8 text-xs w-32">
                          <SelectValue placeholder="تغيير الحالة" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="in_progress">قيد المعالجة</SelectItem>
                          <SelectItem value="resolved">تم الحل</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>

      {/* Detail dialog */}
      <Dialog open={!!detailRow} onOpenChange={(v) => !v && setDetailRow(null)}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>تفاصيل الطلب {detailRow?.trackingNumber}</DialogTitle>
          </DialogHeader>
          {detailRow && (
            <div className="space-y-2 text-sm">
              {Object.entries(detailRow.formData).map(([key, value]) => {
                if (typeof value !== 'string' && typeof value !== 'number') return null
                if (!value) return null
                return (
                  <div key={key} className="bg-secondary rounded px-2 py-1.5">
                    <span className="text-muted-foreground text-xs">{key}: </span>
                    <span className="font-semibold">{String(value)}</span>
                  </div>
                )
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reject dialog */}
      <Dialog open={!!rejectTarget} onOpenChange={(v) => !v && setRejectTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-destructive">رفض الطلب</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); if (rejectTarget) runAction(rejectTarget.id, 'reject', { reason: rejectReason }) }} className="space-y-3">
            <div className="space-y-1.5">
              <Label>سبب الرفض</Label>
              <Textarea value={rejectReason} onChange={e => setRejectReason(e.target.value)} rows={3} required />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRejectTarget(null)}>إلغاء</Button>
              <Button type="submit" variant="destructive">تأكيد الرفض</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Approve dialog (business) */}
      <Dialog open={!!approveTarget} onOpenChange={(v) => !v && setApproveTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>قبول طلب السجل التجاري</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); if (approveTarget) runAction(approveTarget.id, 'approve', { registrationNumber, appointmentDate }) }} className="space-y-3">
            <div className="space-y-1.5">
              <Label>رقم السجل التجاري</Label>
              <Input value={registrationNumber} onChange={e => setRegistrationNumber(e.target.value)} placeholder="مثال: 12345" required />
            </div>
            <div className="space-y-1.5">
              <Label>موعد الاستلام</Label>
              <Input type="date" value={appointmentDate} onChange={e => setAppointmentDate(e.target.value)} required />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setApproveTarget(null)}>إلغاء</Button>
              <Button type="submit">تأكيد القبول</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add fine dialog */}
      <Dialog open={addFineOpen} onOpenChange={setAddFineOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>مخالفة مرور جديدة</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddFine} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label>رقم اللوحة *</Label>
                <Input value={fineForm.plateNumber} onChange={e => setFineForm({...fineForm, plateNumber: e.target.value})} required />
              </div>
              <div className="space-y-1.5">
                <Label>الرقم الوطني</Label>
                <Input value={fineForm.nationalId} onChange={e => setFineForm({...fineForm, nationalId: e.target.value})} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label>نوع المخالفة</Label>
                <Input value={fineForm.violationType} onChange={e => setFineForm({...fineForm, violationType: e.target.value})} placeholder="مثال: سرعة زائدة" />
              </div>
              <div className="space-y-1.5">
                <Label>التاريخ</Label>
                <Input type="date" value={fineForm.violationDate} onChange={e => setFineForm({...fineForm, violationDate: e.target.value})} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <Label>الموقع</Label>
                <Input value={fineForm.location} onChange={e => setFineForm({...fineForm, location: e.target.value})} />
              </div>
              <div className="space-y-1.5">
                <Label>المدينة *</Label>
                <select value={fineForm.city} onChange={e => setFineForm({...fineForm, city: e.target.value})}
                  className="flex h-10 w-full rounded-md border border-input bg-white px-3 text-sm">
                  {CITIES.filter(c => c !== 'all').map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>المبلغ (ريال) *</Label>
              <Input type="number" value={fineForm.amountYer} onChange={e => setFineForm({...fineForm, amountYer: e.target.value})} required inputMode="numeric" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddFineOpen(false)}>إلغاء</Button>
              <Button type="submit" disabled={actionLoading === 'add-fine'}>
                {actionLoading === 'add-fine' ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
                إنشاء
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
