'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/store/use-app-store'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { useToast } from '@/hooks/use-toast'
import { ArrowRight, CreditCard, Banknote, Upload, Loader2, ImageIcon, CheckCircle2, Info, Phone } from 'lucide-react'

type Method = 'cash' | 'hawala'

export function PaymentScreen() {
  const selectedRequestId = useAppStore((s) => s.selectedRequestId)
  const setCitizenView = useAppStore((s) => s.setCitizenView)
  const { toast } = useToast()

  const [method, setMethod] = useState<Method>('cash')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string>('')
  const [submitting, setSubmitting] = useState(false)
  const [hawalaPhone, setHawalaPhone] = useState<string>('يتم التأكيد من المكتب')

  useEffect(() => {
    let active = true
    const run = async () => {
      try {
        const res = await fetch('/api/settings')
        const data = await res.json()
        if (!active) return
        setHawalaPhone(data.settings?.hawala_phone || 'يتم التأكيد من المكتب')
      } catch {
        // silent
      }
    }
    run()
    return () => { active = false }
  }, [])

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    if (!f.type.startsWith('image/')) {
      toast({ title: 'صورة فقط', description: 'ارفع صورة للسند.', variant: 'destructive' })
      return
    }
    setFile(f)
    setPreview(URL.createObjectURL(f))
  }

  async function submitPayment() {
    if (method === 'hawala' && !file) {
      toast({ title: 'ارفع السند', description: 'تحويل الكريمي يتطلب صورة السند.', variant: 'destructive' })
      return
    }
    if (!selectedRequestId) {
      toast({ title: 'لا يوجد طلب محدد', variant: 'destructive' })
      return
    }
    setSubmitting(true)
    try {
      const receiptUrl = file ? `data:${file.name}` : 'cash-on-arrival'
      const res = await fetch('/api/citizen/requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId: selectedRequestId,
          action: 'upload_payment',
          paymentMethod: method,
          receiptUrl,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل رفع السند')
      toast({
        title: 'تم رفع سند الدفع ✓',
        description: 'بانتظار تأكيد الأدمن. سنشعرك فور التأكيد.',
      })
      setCitizenView('tracking')
    } catch (e) {
      toast({ title: 'خطأ', description: (e as Error).message, variant: 'destructive' })
    } finally {
      setSubmitting(false)
    }
  }

  function copyHawalaPhone() {
    if (hawalaPhone === 'يتم التأكيد من المكتب') {
      toast({ title: 'الرقم غير مؤكد بعد', variant: 'destructive' })
      return
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(hawalaPhone).then(() => {
        toast({ title: 'تم نسخ الرقم ✓', description: hawalaPhone })
      }).catch(() => {
        toast({ title: 'تعذر النسخ', variant: 'destructive' })
      })
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-4 space-y-4">
      <Button variant="ghost" onClick={() => setCitizenView('tracking')} className="h-9 -mr-2">
        <ArrowRight className="size-4" /> رجوع للتتبع
      </Button>

      <div className="space-y-2">
        <h1 className="text-xl font-bold text-primary">تأكيد الدفع</h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          ادفع عند الحضور للبصمة، أو حول على الكريمي جوالي، وارفع صورة السند هنا.
        </p>
      </div>

      {/* Hawala phone from admin settings */}
      <Alert className="bg-accent/5 border-accent/40 text-primary">
        <Phone className="size-4 text-accent" />
        <AlertTitle className="text-primary">رقم الكريمي جوالي</AlertTitle>
        <AlertDescription className="text-primary flex items-center justify-between gap-2">
          <span className="font-mono font-bold">{hawalaPhone}</span>
          <Button size="sm" variant="outline" onClick={copyHawalaPhone} className="h-8 text-xs">نسخ</Button>
        </AlertDescription>
      </Alert>

      <Alert className="bg-yellow-50 border-yellow-200 text-yellow-900">
        <Info className="size-4 text-yellow-600" />
        <AlertTitle className="text-yellow-900">تنبيه</AlertTitle>
        <AlertDescription className="text-yellow-800">
          الرسوم يتم تأكيدها من المكتب. لا تدفع لأي طرف خارج التطبيق.
        </AlertDescription>
      </Alert>

      <Card className="bg-white">
        <CardContent className="p-4 space-y-4">
          <h2 className="text-sm font-bold text-primary">اختر طريقة الدفع</h2>
          <RadioGroup value={method} onValueChange={(v) => setMethod(v as Method)} className="gap-3">
            <Label
              htmlFor="cash"
              className={`flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-colors ${
                method === 'cash' ? 'border-accent bg-accent/5' : 'border-border bg-white'
              }`}
            >
              <RadioGroupItem id="cash" value="cash" />
              <span className="flex items-center justify-center size-10 rounded-lg bg-green-100">
                <Banknote className="size-5 text-green-700" />
              </span>
              <div className="flex-1">
                <p className="font-bold text-sm text-primary">كاش عند الحضور</p>
                <p className="text-xs text-muted-foreground">ادفع نقداً في المكتب يوم البصمة.</p>
              </div>
            </Label>

            <Label
              htmlFor="hawala"
              className={`flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-colors ${
                method === 'hawala' ? 'border-accent bg-accent/5' : 'border-border bg-white'
              }`}
            >
              <RadioGroupItem id="hawala" value="hawala" />
              <span className="flex items-center justify-center size-10 rounded-lg bg-yellow-100">
                <CreditCard className="size-5 text-yellow-700" />
              </span>
              <div className="flex-1">
                <p className="font-bold text-sm text-primary">تحويل على الكريمي</p>
                <p className="text-xs text-muted-foreground">حول الرسوم وارفع صورة السند.</p>
              </div>
            </Label>
          </RadioGroup>
        </CardContent>
      </Card>

      {method === 'hawala' && (
        <Card className="bg-white">
          <CardContent className="p-4 space-y-3">
            <h2 className="text-sm font-bold text-primary">رفع صورة السند</h2>
            <label
              htmlFor="receipt"
              className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-border rounded-lg p-6 cursor-pointer hover:border-accent hover:bg-accent/5 transition-colors"
            >
              {preview ? (
                <img src={preview} alt="معاينة السند" className="max-h-48 rounded-md object-contain" />
              ) : (
                <>
                  <span className="flex items-center justify-center size-14 rounded-full bg-secondary">
                    <ImageIcon className="size-7 text-muted-foreground" />
                  </span>
                  <p className="text-sm font-semibold text-primary">اختر صورة السند</p>
                  <p className="text-xs text-muted-foreground">PNG, JPG حتى 5 ميجا</p>
                </>
              )}
              <input
                id="receipt"
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={handleFile}
              />
            </label>
            {file && (
              <div className="flex items-center gap-2 text-xs text-green-700 bg-green-50 border border-green-200 rounded-md p-2">
                <CheckCircle2 className="size-4" />
                <span className="truncate">{file.name}</span>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="sticky bottom-4 z-30">
        <Button
          onClick={submitPayment}
          disabled={submitting || (method === 'hawala' && !file)}
          className="w-full h-12 text-base shadow-lg"
        >
          {submitting ? (
            <Loader2 className="size-5 animate-spin" />
          ) : (
            <Upload className="size-5" />
          )}
          تأكيد الدفع
        </Button>
      </div>
    </div>
  )
}
