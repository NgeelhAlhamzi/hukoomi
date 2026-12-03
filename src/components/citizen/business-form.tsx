'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { Store, Loader2, Send, CheckCircle2, Copy, ArrowRight } from 'lucide-react'
import { useAppStore } from '@/store/use-app-store'

const CITIES = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين'] as const
const BUSINESS_TYPES = ['فردي', 'شركة'] as const

export function BusinessForm() {
  const setCitizenView = useAppStore((s) => s.setCitizenView)
  const user = useAppStore((s) => s.user)
  const { toast } = useToast()

  const [submitting, setSubmitting] = useState(false)
  const [loading, setLoading] = useState(true)
  const [requests, setRequests] = useState<{
    id: string; trackingNumber: string; status: string; tradeName: string
    city: string; adminNote: string; createdAt: string
  }[]>([])
  const [success, setSuccess] = useState<{ trackingNumber: string } | null>(null)
  const [form, setForm] = useState({
    tradeName: '', businessType: 'فردي' as string, activity: '',
    capitalYer: '', ownerName: '', ownerNationalId: '', address: '', city: 'المكلا',
  })

  async function fetchRequests() {
    setLoading(true)
    try {
      const res = await fetch('/api/business-reg')
      const data = await res.json()
      if (res.ok) setRequests(data.requests || [])
    } catch {}
    finally { setLoading(false) }
  }

  useState(() => { fetchRequests() })

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.tradeName || !form.activity || !form.ownerName) {
      toast({ title: 'أكمل الحقول المطلوبة', variant: 'destructive' })
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch('/api/business-reg', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          capitalYer: parseInt(form.capitalYer) || 0,
          ownerName: form.ownerName || user?.name || '',
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل')
      setSuccess({ trackingNumber: data.trackingNumber })
      fetchRequests()
    } catch (err) {
      toast({ title: 'خطأ', description: (err as Error).message, variant: 'destructive' })
    } finally {
      setSubmitting(false)
    }
  }

  function copyTracking() {
    if (success?.trackingNumber) {
      navigator.clipboard.writeText(success.trackingNumber)
      toast({ title: 'تم نسخ الرقم' })
    }
  }

  if (success) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8 text-center space-y-4">
        <div className="flex items-center justify-center size-20 rounded-full bg-green-100 mx-auto">
          <CheckCircle2 className="size-10 text-green-600" />
        </div>
        <h1 className="text-xl font-bold text-primary">تم استلام طلبك</h1>
        <div className="bg-secondary rounded-xl p-4 space-y-2">
          <p className="text-sm text-foreground">رقم التتبع</p>
          <p className="text-2xl font-mono font-bold text-accent">{success.trackingNumber}</p>
          <Button size="sm" variant="outline" className="bg-white" onClick={copyTracking}>
            <Copy className="size-4" /> نسخ الرقم
          </Button>
        </div>
        <div className="bg-secondary rounded-xl p-4 text-sm">
          <p>رسوم القيد: <span className="font-bold">5,000 ريال</span></p>
          <p>رسوم النشر: <span className="font-bold">3,000 ريال</span></p>
          <p>المدة: <span className="font-bold">10 أيام عمل</span></p>
          <p className="mt-1 text-muted-foreground">الحضور مرة واحدة لمكتب السجل التجاري في مدينتك</p>
        </div>
        <Button onClick={() => setSuccess(null)} variant="outline" className="bg-white">طلب جديد</Button>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-4 space-y-4">
      <Button variant="ghost" onClick={() => setCitizenView('home')} className="h-9 -mr-2">
        <ArrowRight className="size-4" /> رجوع
      </Button>
      <div>
        <h1 className="text-xl font-bold text-primary flex items-center gap-2">
          <Store className="size-5 text-accent" /> السجل التجاري
        </h1>
        <p className="text-xs text-muted-foreground mt-1">رسوم القيد 5000 ريال + رسوم النشر 3000 ريال — المدة 10 أيام</p>
      </div>

      <Card className="bg-white">
        <CardContent className="p-4">
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1.5">
              <Label>الاسم التجاري *</Label>
              <Input value={form.tradeName} onChange={e => setForm({...form, tradeName: e.target.value})} placeholder="مثال: مؤسسة الخير التجارية" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>نوع النشاط *</Label>
                <select value={form.businessType} onChange={e => setForm({...form, businessType: e.target.value})}
                  className="flex h-12 w-full rounded-md border border-input bg-white px-3 py-2 text-base">
                  {BUSINESS_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>رأس المال (ريال)</Label>
                <Input type="number" value={form.capitalYer} onChange={e => setForm({...form, capitalYer: e.target.value})} placeholder="0" inputMode="numeric" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>النشاط *</Label>
              <Input value={form.activity} onChange={e => setForm({...form, activity: e.target.value})} placeholder="مثال: تجارة تجزئة" required />
            </div>
            <div className="space-y-1.5">
              <Label>اسم المالك *</Label>
              <Input value={form.ownerName} onChange={e => setForm({...form, ownerName: e.target.value})} placeholder="الاسم الكامل" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>الرقم الوطني</Label>
                <Input value={form.ownerNationalId} onChange={e => setForm({...form, ownerNationalId: e.target.value})} placeholder="أرقام فقط" inputMode="numeric" />
              </div>
              <div className="space-y-1.5">
                <Label>المدينة *</Label>
                <select value={form.city} onChange={e => setForm({...form, city: e.target.value})}
                  className="flex h-12 w-full rounded-md border border-input bg-white px-3 py-2 text-base">
                  {CITIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>العنوان</Label>
              <Input value={form.address} onChange={e => setForm({...form, address: e.target.value})} placeholder="عنوان النشاط" />
            </div>
            <Button type="submit" disabled={submitting} className="w-full h-12">
              {submitting ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              إرسال الطلب
            </Button>
          </form>
        </CardContent>
      </Card>

      {requests.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-bold text-primary">طلباتي السابقة</h2>
          {requests.map(r => (
            <Card key={r.id} className="bg-white">
              <CardContent className="p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-sm text-primary">{r.tradeName}</p>
                  <Badge className={r.status === 'approved' ? 'bg-green-100 text-green-800' : r.status === 'rejected' ? 'bg-red-100 text-red-800' : 'bg-yellow-100 text-yellow-800'}>
                    {r.status === 'approved' ? 'مقبول' : r.status === 'rejected' ? 'مرفوض' : r.status === 'needs_correction' ? 'يطلب تعديل' : 'قيد المراجعة'}
                  </Badge>
                </div>
                <p className="text-xs font-mono text-accent">{r.trackingNumber}</p>
                {r.adminNote && <p className="text-xs text-muted-foreground">{r.adminNote}</p>}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
