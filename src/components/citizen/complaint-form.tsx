'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import { MessageSquare, Loader2, Send, CheckCircle2, Copy, ArrowRight } from 'lucide-react'
import { useAppStore } from '@/store/use-app-store'

const CITIES = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين'] as const
const COMPLAINT_TYPES = ['شكوى', 'اقتراح'] as const
const DEPARTMENTS = ['الأحوال', 'المرور', 'السجل', 'الضرائب', 'الجوازات'] as const

export function ComplaintForm() {
  const setCitizenView = useAppStore((s) => s.setCitizenView)
  const user = useAppStore((s) => s.user)
  const { toast } = useToast()

  const [submitting, setSubmitting] = useState(false)
  const [loading, setLoading] = useState(true)
  const [complaints, setComplaints] = useState<{
    id: string; trackingNumber: string; status: string; complaintType: string
    department: string; title: string; city: string; adminNote: string; createdAt: string
  }[]>([])
  const [success, setSuccess] = useState<{ trackingNumber: string } | null>(null)
  const [form, setForm] = useState({
    complaintType: 'شكوى' as string, department: 'الأحوال' as string,
    title: '', description: '', city: 'المكلا',
  })

  async function fetchComplaints() {
    setLoading(true)
    try {
      const res = await fetch('/api/complaints')
      const data = await res.json()
      if (res.ok) setComplaints(data.complaints || [])
    } catch {}
    finally { setLoading(false) }
  }

  useState(() => { fetchComplaints() })

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title || !form.description) {
      toast({ title: 'أكمل الحقول المطلوبة', variant: 'destructive' })
      return
    }
    setSubmitting(true)
    try {
      const res = await fetch('/api/complaints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل')
      setSuccess({ trackingNumber: data.trackingNumber })
      fetchComplaints()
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
        <h1 className="text-xl font-bold text-primary">تم استلام {form.complaintType === 'شكوى' ? 'شكواك' : 'اقتراحك'}</h1>
        <div className="bg-secondary rounded-xl p-4 space-y-2">
          <p className="text-sm text-foreground">رقم التتبع</p>
          <p className="text-2xl font-mono font-bold text-accent">{success.trackingNumber}</p>
          <Button size="sm" variant="outline" className="bg-white" onClick={copyTracking}>
            <Copy className="size-4" /> نسخ الرقم
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">تقدر تتابع حالتك من صفحة "استعلام عن طلب"</p>
        <Button onClick={() => setSuccess(null)} variant="outline" className="bg-white">شكوى جديدة</Button>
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
          <MessageSquare className="size-5 text-accent" /> شكوى أو اقتراح
        </h1>
        <p className="text-xs text-muted-foreground mt-1">أرسل شكواك أو اقتراحك للإدارة وتابع الحالة</p>
      </div>

      <Card className="bg-white">
        <CardContent className="p-4">
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>النوع *</Label>
                <select value={form.complaintType} onChange={e => setForm({...form, complaintType: e.target.value})}
                  className="flex h-12 w-full rounded-md border border-input bg-white px-3 py-2 text-base">
                  {COMPLAINT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>القسم *</Label>
                <select value={form.department} onChange={e => setForm({...form, department: e.target.value})}
                  className="flex h-12 w-full rounded-md border border-input bg-white px-3 py-2 text-base">
                  {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>المدينة *</Label>
              <select value={form.city} onChange={e => setForm({...form, city: e.target.value})}
                className="flex h-12 w-full rounded-md border border-input bg-white px-3 py-2 text-base">
                {CITIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>العنوان *</Label>
              <Input value={form.title} onChange={e => setForm({...form, title: e.target.value})} placeholder="عنوان مختصر" required />
            </div>
            <div className="space-y-1.5">
              <Label>الوصف *</Label>
              <Textarea value={form.description} onChange={e => setForm({...form, description: e.target.value})} placeholder="اكتب التفاصيل..." rows={4} required />
            </div>
            <Button type="submit" disabled={submitting} className="w-full h-12">
              {submitting ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              إرسال
            </Button>
          </form>
        </CardContent>
      </Card>

      {complaints.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-bold text-primary">شكاواي السابقة</h2>
          {complaints.map(c => (
            <Card key={c.id} className="bg-white">
              <CardContent className="p-3 space-y-1">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-sm text-primary">{c.title}</p>
                  <Badge className={
                    c.status === 'resolved' ? 'bg-green-100 text-green-800' :
                    c.status === 'in_progress' ? 'bg-blue-100 text-blue-800' : 'bg-yellow-100 text-yellow-800'
                  }>
                    {c.status === 'resolved' ? 'تم الحل' : c.status === 'in_progress' ? 'قيد المعالجة' : 'جديدة'}
                  </Badge>
                </div>
                <p className="text-xs font-mono text-accent">{c.trackingNumber}</p>
                <p className="text-xs text-muted-foreground">{c.complaintType} — {c.department} — {c.city}</p>
                {c.adminNote && (
                  <p className="text-xs bg-blue-50 border border-blue-200 rounded p-1.5 mt-1 text-blue-700">
                    رد الإدارة: {c.adminNote}
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
