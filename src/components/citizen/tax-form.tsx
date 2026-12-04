'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import { Receipt, Loader2, Send, CheckCircle2, Copy, ArrowRight, Coins } from 'lucide-react'
import { useAppStore } from '@/store/use-app-store'

const CITIES = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين'] as const
const TAX_TYPES = ['دخل', 'مبيعات', 'عقار'] as const
const TAX_RATES: Record<string, number> = { 'دخل': 0.15, 'مبيعات': 0.05, 'عقار': 0.02 }

export function TaxForm() {
  const setCitizenView = useAppStore((s) => s.setCitizenView)
  const user = useAppStore((s) => s.user)
  const { toast } = useToast()

  const [submitting, setSubmitting] = useState(false)
  const [loading, setLoading] = useState(true)
  const [payments, setPayments] = useState<{
    id: string; trackingNumber: string; status: string; taxType: string
    taxYear: string; amountDueYer: number; amountPaidYer: number; city: string
  }[]>([])
  const [paying, setPaying] = useState<string | null>(null)
  const [success, setSuccess] = useState<{ trackingNumber: string; amountDue: number } | null>(null)
  const [form, setForm] = useState({
    taxNumber: '', taxpayerName: '', taxType: 'دخل' as string,
    taxYear: new Date().getFullYear().toString(), incomeAmount: '', city: 'المكلا',
  })

  async function fetchPayments() {
    setLoading(true)
    try {
      const res = await fetch('/api/tax-pay')
      const data = await res.json()
      if (res.ok) setPayments(data.payments || [])
    } catch {}
    finally { setLoading(false) }
  }

  useState(() => { fetchPayments() })

  // Calculate amount due based on tax type and income
  const calculatedAmount = form.incomeAmount
    ? Math.round(parseInt(form.incomeAmount) * (TAX_RATES[form.taxType] || 0))
    : 0

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.taxNumber || !form.taxType) {
      toast({ title: 'أكمل الحقول المطلوبة', variant: 'destructive' })
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch('/api/tax-pay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taxNumber: form.taxNumber,
          taxpayerName: form.taxpayerName || user?.name || '',
          taxType: form.taxType,
          taxYear: form.taxYear,
          amountDueYer: calculatedAmount,
          city: form.city,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل')
      setSuccess({ trackingNumber: data.trackingNumber, amountDue: data.amountDue || calculatedAmount })
      fetchPayments()
    } catch (err) {
      toast({ title: 'خطأ', description: (err as Error).message, variant: 'destructive' })
    } finally {
      setSubmitting(false)
    }
  }

  async function handlePay(paymentId: string, amount: number) {
    setPaying(paymentId)
    try {
      const res = await fetch('/api/tax-pay', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentId, action: 'pay' }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل السداد')
      toast({ title: 'تم سداد الضريبة بنجاح' })
      setPayments(prev => prev.map(p => p.id === paymentId ? { ...p, status: 'paid', amountPaidYer: amount } : p))
    } catch (err) {
      toast({ title: 'خطأ', description: (err as Error).message, variant: 'destructive' })
    } finally {
      setPaying(null)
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
        <h1 className="text-xl font-bold text-primary">تم إنشاء طلب الضريبة</h1>
        <div className="bg-secondary rounded-xl p-4 space-y-2">
          <p className="text-sm text-foreground">رقم التتبع</p>
          <p className="text-2xl font-mono font-bold text-accent">{success.trackingNumber}</p>
          <Button size="sm" variant="outline" className="bg-white" onClick={copyTracking}>
            <Copy className="size-4" /> نسخ الرقم
          </Button>
        </div>
        <div className="bg-accent/10 border border-accent/40 rounded-xl p-4">
          <p className="text-sm text-foreground">المبلغ المستحق</p>
          <p className="text-2xl font-bold text-accent">{success.amountDue.toLocaleString('ar')} ريال</p>
          <Button className="mt-2 h-10" onClick={() => { setSuccess(null) }}>
            <Coins className="size-4" /> سداد الآن
          </Button>
        </div>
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
          <Receipt className="size-5 text-accent" /> سداد الضرائب
        </h1>
        <p className="text-xs text-muted-foreground mt-1">ضريبة الدخل 15% — ضريبة المبيعات 5% — السداد فوري أونلاين</p>
      </div>

      <Card className="bg-white">
        <CardContent className="p-4">
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>الرقم الضريبي *</Label>
                <Input value={form.taxNumber} onChange={e => setForm({...form, taxNumber: e.target.value})} placeholder="رقم الملف الضريبي" required />
              </div>
              <div className="space-y-1.5">
                <Label>اسم المكلف</Label>
                <Input value={form.taxpayerName} onChange={e => setForm({...form, taxpayerName: e.target.value})} placeholder={user?.name || 'الاسم'} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>نوع الضريبة *</Label>
                <select value={form.taxType} onChange={e => setForm({...form, taxType: e.target.value})}
                  className="flex h-12 w-full rounded-md border border-input bg-white px-3 py-2 text-base">
                  {TAX_TYPES.map(t => <option key={t} value={t}>ضريبة {t} ({(TAX_RATES[t] * 100)}%)</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>السنة *</Label>
                <Input type="number" value={form.taxYear} onChange={e => setForm({...form, taxYear: e.target.value})} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>المبلغ الخاضع للضريبة (ريال)</Label>
                <Input type="number" value={form.incomeAmount} onChange={e => setForm({...form, incomeAmount: e.target.value})} placeholder="0" inputMode="numeric" />
              </div>
              <div className="space-y-1.5">
                <Label>المدينة *</Label>
                <select value={form.city} onChange={e => setForm({...form, city: e.target.value})}
                  className="flex h-12 w-full rounded-md border border-input bg-white px-3 py-2 text-base">
                  {CITIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
            {calculatedAmount > 0 && (
              <div className="bg-accent/10 border border-accent/40 rounded-lg p-3 text-center">
                <p className="text-xs text-muted-foreground">المبلغ المستحق ({(TAX_RATES[form.taxType] * 100)}%)</p>
                <p className="text-2xl font-bold text-accent">{calculatedAmount.toLocaleString('ar')} ريال</p>
              </div>
            )}
            <Button type="submit" disabled={submitting} className="w-full h-12">
              {submitting ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              إنشاء طلب الضريبة
            </Button>
          </form>
        </CardContent>
      </Card>

      {payments.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-bold text-primary">طلباتي السابقة</h2>
          {payments.map(p => (
            <Card key={p.id} className="bg-white">
              <CardContent className="p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-sm text-primary">ضريبة {p.taxType} — {p.taxYear}</p>
                  <Badge className={p.status === 'paid' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}>
                    {p.status === 'paid' ? 'مدفوعة' : 'معلقة'}
                  </Badge>
                </div>
                <p className="text-xs font-mono text-accent">{p.trackingNumber}</p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-sm font-bold">{p.amountDueYer.toLocaleString('ar')} ريال</span>
                  {p.status === 'pending' && (
                    <Button size="sm" onClick={() => handlePay(p.id, p.amountDueYer)} disabled={paying === p.id}>
                      {paying === p.id ? <Loader2 className="size-4 animate-spin" /> : <Coins className="size-4" />}
                      سداد
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
