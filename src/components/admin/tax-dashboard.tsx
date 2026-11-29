'use client'

import { useEffect, useState, useMemo } from 'react'
import { useAppStore } from '@/store/use-app-store'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import {
  Shield, LogOut, Menu, Clock, CheckCircle2, XCircle, FileText, Loader2,
  ArrowRight, MapPin, Eye,
} from 'lucide-react'
import { statusLabel, statusPercent } from '@/lib/status'

type TaxRequest = {
  id: string
  trackingNumber: string
  applicantName: string
  serviceName: string
  status: string
  progress: number
  city: string
  notes: string
  createdAt: string
  updatedAt: string
}

export function TaxDashboard() {
  const user = useAppStore((s) => s.user)
  const logout = useAppStore((s) => s.logout)
  const { toast } = useToast()

  const [requests, setRequests] = useState<TaxRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [cityFilter, setCityFilter] = useState('all')
  const [rejectDialog, setRejectDialog] = useState<{ open: boolean; requestId: string; reason: string }>({
    open: false, requestId: '', reason: '',
  })
  const [imageDialog, setImageDialog] = useState<{ open: boolean; url: string; name: string }>({
    open: false, url: '', name: '',
  })
  const [docs, setDocs] = useState<Record<string, Array<{ file_name: string; file_url: string }>>>({})

  async function fetchRequests() {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/requests?status=all&city=all', { credentials: 'same-origin' })
      const data = await res.json()
      setRequests(data.requests || [])
    } catch {
      setRequests([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchRequests()
  }, [])

  // Fetch documents for each request
  useEffect(() => {
    if (requests.length === 0) return
    const fetchDocs = async () => {
      const docsMap: Record<string, Array<{ file_name: string; file_url: string }>> = {}
      for (const r of requests) {
        try {
          const res = await fetch(`/api/citizen/requests/${r.id}/documents`, { credentials: 'same-origin' })
          if (res.ok) {
            const data = await res.json()
            docsMap[r.id] = data.documents || []
          }
        } catch { /* ignore */ }
      }
      setDocs(docsMap)
    }
    fetchDocs()
  }, [requests])

  // Stats
  const stats = useMemo(() => {
    const pending = requests.filter((r) => r.status === 'pending_review' || r.status === 'awaiting_payment_confirmation').length
    const approvedToday = requests.filter((r) => {
      if (r.status !== 'completed') return false
      const today = new Date()
      const updated = new Date(r.updatedAt)
      return today.toDateString() === updated.toDateString()
    }).length
    const rejected = requests.filter((r) => r.status === 'rejected').length
    return { pending, approvedToday, rejected }
  }, [requests])

  // Filter by city
  const filtered = cityFilter === 'all'
    ? requests
    : requests.filter((r) => {
      try {
        const n = JSON.parse(r.notes || '{}')
        return n.city === cityFilter
      } catch {
        return false
      }
    })

  async function handleAction(requestId: string, action: 'accept' | 'reject') {
    if (action === 'reject') {
      setRejectDialog({ open: true, requestId, reason: '' })
      return
    }
    try {
      const res = await fetch('/api/admin/requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ requestId, action: 'accept' }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل')
      toast({ title: 'تم اعتماد السداد', description: `رقم الإيصال TAX-${requestId.slice(0, 6).toUpperCase()}` })
      fetchRequests()
    } catch (e) {
      toast({ title: 'خطأ', description: (e as Error).message, variant: 'destructive' })
    }
  }

  async function confirmReject() {
    const { requestId, reason } = rejectDialog
    if (!reason.trim()) {
      toast({ title: 'اكتب سبب الرفض', variant: 'destructive' })
      return
    }
    try {
      const res = await fetch('/api/admin/requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ requestId, action: 'reject', rejectReason: reason }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل')
      toast({ title: 'تم رفض السداد', description: reason })
      setRejectDialog({ open: false, requestId: '', reason: '' })
      fetchRequests()
    } catch (e) {
      toast({ title: 'خطأ', description: (e as Error).message, variant: 'destructive' })
    }
  }

  async function handleLogout() {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' })
    } catch { /* ignore */ }
    logout()
    window.location.href = '/'
  }

  const CITIES = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين']

  return (
    <div className="min-h-screen flex flex-col bg-secondary">
      {/* Top bar */}
      <div className="sticky top-0 z-40 bg-primary text-primary-foreground border-b border-primary-foreground/10">
        <div className="px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Shield className="size-5 text-accent" />
            <div className="text-sm font-bold">حكومي - الضرائب</div>
            <Badge className="text-xs bg-accent text-primary border-accent">أدمن الضرائب</Badge>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleLogout}
            className="text-primary-foreground hover:bg-primary-foreground/10 size-10"
            aria-label="تسجيل الخروج"
          >
            <LogOut className="size-5" />
          </Button>
        </div>
      </div>

      <div className="flex-1 p-4 sm:p-6 max-w-[1400px] w-full mx-auto space-y-6">
        {/* Stats bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Card className="bg-orange-50 border-orange-300">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="size-12 rounded-xl bg-orange-100 flex items-center justify-center shrink-0">
                <Clock className="size-6 text-orange-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-orange-700">{stats.pending}</p>
                <p className="text-xs text-orange-600 font-medium">بانتظار التحقق المالي</p>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-green-50 border-green-300">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="size-12 rounded-xl bg-green-100 flex items-center justify-center shrink-0">
                <CheckCircle2 className="size-6 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-green-700">{stats.approvedToday}</p>
                <p className="text-xs text-green-600 font-medium">سدادات معتمدة اليوم</p>
              </div>
            </CardContent>
          </Card>
          <Card className="bg-red-50 border-red-300">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="size-12 rounded-xl bg-red-100 flex items-center justify-center shrink-0">
                <XCircle className="size-6 text-red-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-red-700">{stats.rejected}</p>
                <p className="text-xs text-red-600 font-medium">مرفوضة / ناقصة البيانات</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* City filter */}
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-primary shrink-0">فلتر المحافظة:</span>
          <Select value={cityFilter} onValueChange={setCityFilter}>
            <SelectTrigger className="w-40 h-9 bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">الكل</SelectItem>
              {CITIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {/* Requests table */}
        <Card className="bg-white">
          <CardContent className="p-0">
            {loading ? (
              <div className="p-4 space-y-2">
                {[0, 1, 2].map((i) => <Skeleton key={i} className="h-16 rounded-lg" />)}
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-muted-foreground">لا توجد طلبات سداد ضرائب</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-secondary border-b border-border">
                    <tr>
                      <th className="text-right p-3 font-bold text-primary">رقم الطلب</th>
                      <th className="text-right p-3 font-bold text-primary">اسم المكلف</th>
                      <th className="text-right p-3 font-bold text-primary">المحافظة</th>
                      <th className="text-right p-3 font-bold text-primary">الحالة</th>
                      <th className="text-right p-3 font-bold text-primary">السند</th>
                      <th className="text-right p-3 font-bold text-primary">الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((r) => {
                      let notesData: { city?: string; requestType?: string; formData?: { taxNumber?: string; taxType?: string; amount?: string; paymentMethod?: string; referenceNumber?: string; paymentDate?: string } } = {}
                      try { notesData = JSON.parse(r.notes || '{}') } catch { /* ignore */ }
                      const reqDocs = docs[r.id] || []
                      return (
                        <tr key={r.id} className="border-b border-border hover:bg-secondary/50">
                          <td className="p-3 font-mono text-xs text-accent">{r.trackingNumber}</td>
                          <td className="p-3 text-foreground">{r.applicantName}</td>
                          <td className="p-3 text-foreground">{notesData.city || '—'}</td>
                          <td className="p-3">
                            <Badge className={cn(
                              'text-xs',
                              r.status === 'completed' && 'bg-green-100 text-green-800 border-green-300',
                              r.status === 'rejected' && 'bg-red-100 text-red-800 border-red-300',
                              r.status === 'pending_review' && 'bg-orange-100 text-orange-800 border-orange-300',
                              !['completed', 'rejected', 'pending_review'].includes(r.status) && 'bg-yellow-100 text-yellow-800 border-yellow-300',
                            )}>
                              {statusLabel(r.status)} {statusPercent(r.status)}%
                            </Badge>
                          </td>
                          <td className="p-3">
                            {reqDocs.length > 0 ? (
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8"
                                onClick={() => setImageDialog({ open: true, url: reqDocs[0].file_url, name: reqDocs[0].file_name })}
                              >
                                <Eye className="size-3.5" /> عرض
                              </Button>
                            ) : (
                              <span className="text-xs text-muted-foreground">لا يوجد</span>
                            )}
                          </td>
                          <td className="p-3">
                            <div className="flex gap-1">
                              <Button
                                size="sm"
                                className="h-8 bg-green-600 hover:bg-green-700 text-white"
                                onClick={() => handleAction(r.id, 'accept')}
                                disabled={r.status === 'completed' || r.status === 'rejected'}
                              >
                                <CheckCircle2 className="size-3.5" /> قبول
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-8 border-red-400 text-red-600 hover:bg-red-50"
                                onClick={() => handleAction(r.id, 'reject')}
                                disabled={r.status === 'completed' || r.status === 'rejected'}
                              >
                                <XCircle className="size-3.5" /> رفض
                              </Button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Reject dialog */}
      <Dialog open={rejectDialog.open} onOpenChange={(v) => setRejectDialog({ ...rejectDialog, open: v })}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>رفض السداد</DialogTitle>
            <DialogDescription>اكتب سبب الرفض</DialogDescription>
          </DialogHeader>
          <Textarea
            value={rejectDialog.reason}
            onChange={(e) => setRejectDialog({ ...rejectDialog, reason: e.target.value })}
            placeholder="مثال: رقم المرجع غير مطابق لكشف التحصيل"
            className="min-h-24"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialog({ open: false, requestId: '', reason: '' })}>
              إلغاء
            </Button>
            <Button onClick={confirmReject} className="bg-red-600 hover:bg-red-700 text-white">
              تأكيد الرفض
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Image preview dialog */}
      <Dialog open={imageDialog.open} onOpenChange={(v) => setImageDialog({ ...imageDialog, open: v })}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{imageDialog.name}</DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-center">
            {imageDialog.url.endsWith('.pdf') ? (
              <FileText className="size-24 text-muted-foreground" />
            ) : (
              <img src={imageDialog.url} alt={imageDialog.name} className="max-w-full max-h-[60vh] rounded-lg" />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
