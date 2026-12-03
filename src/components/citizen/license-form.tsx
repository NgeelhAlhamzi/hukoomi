'use client'

import { useEffect, useState, useRef } from 'react'
import { useAppStore } from '@/store/use-app-store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import {
  ArrowRight, ArrowLeft, Loader2, Upload, CheckCircle2, X, Send, Save,
  FileText, Check, Clock, Sparkles, AlertCircle, Copy,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// === License service constants ===
const LICENSE_SERVICE_ID = '102409e0-11d3-4947-abba-5c2a2a3018a5'
const LICENSE_SERVICE_TITLE = 'رخصة قيادة'

const REQUEST_TYPES = ['جديدة', 'تجديد', 'بدل فاقد', 'إضافة فئة'] as const
const GOVERNORATES = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين', 'حضرموت', 'الحديدة', 'ذمار'] as const
const GENDERS = ['ذكر', 'أنثى'] as const

// === Form field definition ===
type FormValues = {
  requestType: string
  fullNameAr: string
  idNumber: string
  dob: string
  gender: string
  bloodType: string
  phone: string
  governorate: string
  oldLicenseNumber: string
  licenseClass: string
  notes: string
}

const EMPTY: FormValues = {
  requestType: '',
  fullNameAr: '',
  idNumber: '',
  dob: '',
  gender: '',
  bloodType: '',
  phone: '',
  governorate: '',
  oldLicenseNumber: '',
  licenseClass: '',
  notes: '',
}

// === Default documents (fallback if DB has none) ===
type DocDef = { key: string; label: string; required: boolean; note?: string }

function getDefaultDocs(): DocDef[] {
  return [
    { key: 'idCardCopy', label: 'صورة البطاقة الشخصية', required: true },
    { key: 'photo4x6', label: 'صورتين شخصية 4x6', required: true },
    { key: 'medicalCheck', label: 'الفحص الطبي / فصيلة الدم', required: true },
    { key: 'ageProof', label: 'إثبات العمر 18 سنة وفوق', required: true },
    { key: 'licenseForm', label: 'استمارة طلب رخصة من المرور', required: true },
  ]
}

// === Image resizing helper ===
async function resizeImage(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        const maxW = 800; let w = img.width, h = img.height
        if (w > maxW) { h = Math.round(h * maxW / w); w = maxW }
        canvas.width = w; canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) { reject(new Error('no ctx')); return }
        ctx.drawImage(img, 0, 0, w, h)
        canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('no blob')), 'image/jpeg', 0.7)
      }
      img.onerror = reject; img.src = e.target?.result as string
    }
    reader.onerror = reject; reader.readAsDataURL(file)
  })
}

// === Upload helper ===
async function uploadFile(blob: Blob, fieldKey: string, appId: string): Promise<string | null> {
  try {
    const fd = new FormData()
    fd.append('file', blob, `${fieldKey}.jpg`)
    fd.append('fieldKey', fieldKey)
    fd.append('appId', appId)
    const res = await fetch('/api/upload', { method: 'POST', body: fd, credentials: 'same-origin' })
    const data = await res.json()
    return data.ok ? data.url : null
  } catch { return null }
}

// === Fetch documents from application_documents for a given application ===
async function fetchDocuments(appId: string): Promise<Record<string, string | null>> {
  try {
    const res = await fetch(`/api/citizen/requests/${appId}/documents`, { credentials: 'same-origin' })
    if (!res.ok) return {}
    const data = await res.json()
    const docs: Record<string, string | null> = {}
    for (const doc of (data.documents || [])) {
      const fileName = doc.fileName || ''
      const fieldKey = fileName.split('_')[0]
      if (fieldKey) docs[fieldKey] = doc.fileUrl
    }
    return docs
  } catch { return {} }
}

// === Document upload component ===
function DocUpload({ doc, onChange, initialUrl }: { doc: DocDef; onChange: (url: string | null, blob: Blob | null) => void; initialUrl?: string | null }) {
  const [fileName, setFileName] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(initialUrl || null)
  const [uploaded, setUploaded] = useState(!!initialUrl)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (initialUrl && initialUrl !== preview) {
      setPreview(initialUrl)
      setUploaded(true)
    }
  }, [initialUrl])

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null)
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') { setError('نوع غير مدعوم'); return }
    if (file.size > 5 * 1024 * 1024) { setError('حجم كبير، حد أقصى 5 ميجا'); return }
    setBusy(true)
    try {
      let blob: Blob = file
      if (file.type.startsWith('image/')) blob = await resizeImage(file)
      const url = URL.createObjectURL(blob)
      setPreview(url); setFileName(file.name); setUploaded(true)
      onChange(url, blob)
    } catch { setError('فشل معالجة الصورة') } finally { setBusy(false) }
  }

  function clear() {
    setFileName(null); setPreview(null); setError(null); setUploaded(false)
    onChange(null, null)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="space-y-1.5">
      <Label className="flex items-center gap-1">{doc.label}{doc.required && <span className="text-destructive">*</span>}</Label>
      {doc.note && <p className="text-xs text-red-600 flex items-center gap-1"><AlertCircle className="size-3" />{doc.note}</p>}
      <input ref={inputRef} type="file" className="hidden" onChange={handleFile} accept="image/*,application/pdf" />
      <div
        onClick={() => !uploaded && !busy && inputRef.current?.click()}
        className={cn(
          'flex items-center gap-2 p-3 rounded-xl border-2 transition bg-white',
          uploaded ? 'border-green-300 bg-green-50' : 'border-dashed border-border hover:border-accent cursor-pointer'
        )}
      >
        <div className={cn('size-9 rounded-lg flex items-center justify-center shrink-0', uploaded ? 'bg-green-100' : 'bg-primary/10')}>
          {busy ? <Loader2 className="size-5 text-primary animate-spin" /> : uploaded ? <CheckCircle2 className="size-5 text-green-600" /> : <Upload className="size-5 text-primary" />}
        </div>
        <div className="flex-1 min-w-0">
          {uploaded ? <p className="text-sm font-medium text-green-800 truncate">{fileName || 'تم الرفع'}</p> : <p className="text-sm text-muted-foreground">اضغط لاختيار ملف</p>}
        </div>
        {preview && (preview.startsWith('data:') || preview.startsWith('/uploads/') || preview.startsWith('blob:')) ? (
          <img src={preview} alt="معاينة" className="size-10 rounded object-cover shrink-0 border border-border" />
        ) : null}
        {uploaded && !preview && <FileText className="size-5 text-muted-foreground shrink-0" />}
        {uploaded && !busy && (
          <button type="button" onClick={(e) => { e.stopPropagation(); clear() }} className="size-7 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 flex items-center justify-center shrink-0">
            <X className="size-4" />
          </button>
        )}
      </div>
      {error && <p className="text-xs text-destructive font-medium">{error}</p>}
    </div>
  )
}

// === Main form component ===
export function LicenseForm() {
  const setCitizenView = useAppStore((s) => s.setCitizenView)
  const selectRequest = useAppStore((s) => s.selectRequest)
  const user = useAppStore((s) => s.user)
  const city = useAppStore((s) => s.city)
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [savingDraft, setSavingDraft] = useState(false)
  const [step, setStep] = useState(0) // 0=type, 1=personal, 2=docs, 3=review
  const [values, setValues] = useState<FormValues>({ ...EMPTY })
  const [docUrls, setDocUrls] = useState<Record<string, string | null>>({})
  const [docBlobs, setDocBlobs] = useState<Record<string, Blob | null>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [draftId, setDraftId] = useState<string | null>(null)
  const [showDraftPrompt, setShowDraftPrompt] = useState(false)
  const [success, setSuccess] = useState<{ trackingNumber: string; id: string } | null>(null)
  // Documents loaded from DB (services.required_docs)
  const [docs, setDocs] = useState<DocDef[]>(getDefaultDocs())
  const [svcData, setSvcData] = useState<{ price: number | null; duration: number | null; title: string }>({ price: null, duration: null, title: '' })

  const requestType = values.requestType
  const needsOldLicense = requestType === 'تجديد' || requestType === 'بدل فاقد' || requestType === 'إضافة فئة'

  const stepTitles = ['نوع الطلب', 'البيانات الشخصية', 'المستندات', 'مراجعة وإرسال']
  const totalSteps = stepTitles.length

  useEffect(() => {
    let active = true
    async function init() {
      setLoading(true)
      try {
        // Load service data (including documents from services.required_docs)
        const svcRes = await fetch('/api/services', { credentials: 'same-origin' })
        if (svcRes.ok) {
          const svcData = await svcRes.json()
          const svc = (svcData.services || []).find((s: { code?: string; name?: string }) =>
            s.code === 'LICENSE' || (s.name || '').includes('رخصة')
          )
          if (svc) {
            setSvcData({ price: svc.priceNumber || 0, duration: svc.duration_days, title: svc.name || svc.title })
            // Read documents from services.required_docs (flat text[] array from DB)
            const reqDocs = svc.required_documents || svc.documents || []
            if (reqDocs.length > 0) {
              // Map flat doc labels to DocDef with generated keys
              const mapped: DocDef[] = reqDocs.map((label: string, i: number) => ({
                key: `doc${i}`,
                label,
                required: true,
              }))
              setDocs(mapped)
            }
          }
        }
        // Pre-fill from user profile
        if (user) {
          setValues(v => ({
            ...v,
            fullNameAr: v.fullNameAr || user.name || '',
            phone: v.phone || user.phone || '',
            governorate: v.governorate || city || '',
          }))
        }
        // Check for existing draft
        if (user?.id) {
          try {
            const r = await fetch('/api/citizen/requests?status=drafts', { credentials: 'same-origin' })
            if (r.ok) {
              const d = await r.json()
              const draft = (d.requests || []).find((x: { status: string; serviceName: string; formData: Record<string, unknown> }) =>
                x.status === 'draft' && (x.serviceName || '').includes('رخصة')
              )
              if (draft) {
                setDraftId(draft.id)
                const fd = draft.formData || {}
                setValues({
                  requestType: (fd.requestType as string) || '',
                  fullNameAr: (fd.fullNameAr as string) || '',
                  idNumber: (fd.idNumber as string) || '',
                  dob: (fd.dob as string) || '',
                  gender: (fd.gender as string) || '',
                  bloodType: (fd.bloodType as string) || '',
                  phone: (fd.phone as string) || '',
                  governorate: (fd.governorate as string) || (fd.city as string) || '',
                  oldLicenseNumber: (fd.oldLicenseNumber as string) || '',
                  licenseClass: (fd.licenseClass as string) || '',
                  notes: (fd.notes as string) || '',
                })
                const savedDocs = await fetchDocuments(draft.id)
                setDocUrls(savedDocs)
                setShowDraftPrompt(true)
              }
            }
          } catch {}
        }
      } catch {} finally { if (active) setLoading(false) }
    }
    init()
    return () => { active = false }
  }, [user, city])

  function validateField(key: string, value: string): string | null {
    if (!value?.trim()) return 'هذا الحقل مطلوب'
    if (key === 'idNumber' && !/^\d+$/.test(value)) return 'أرقام فقط'
    if (key === 'phone' && !/^\d+$/.test(value)) return 'أرقام فقط'
    if (key === 'phone' && value.length < 9) return 'رقم الهاتف غير صحيح'
    if (key === 'fullNameAr' && value.trim().split(/\s+/).length < 3) return 'اكتب الاسم الكامل'
    return null
  }

  function validateCurrentStep(): boolean {
    const errs: Record<string, string> = {}
    if (step === 0 && !requestType) errs.requestType = 'اختر نوع الطلب'
    if (step === 1) {
      const requiredFields: (keyof FormValues)[] = ['fullNameAr', 'idNumber', 'dob', 'gender', 'bloodType', 'phone', 'governorate']
      if (needsOldLicense) requiredFields.push('oldLicenseNumber')
      for (const key of requiredFields) {
        const e = validateField(key, values[key] || '')
        if (e) errs[key] = e
      }
    }
    if (step === 2) {
      for (const d of docs) {
        if (d.required && !docUrls[d.key]) errs[d.key] = 'هذا المستند مطلوب'
      }
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  function next() {
    if (validateCurrentStep()) {
      if (step < totalSteps - 1) setStep(step + 1)
    }
  }
  function prev() {
    if (step > 0) setStep(step - 1)
  }

  async function autoFill() {
    try {
      const r = await fetch('/api/citizen/profile', { credentials: 'same-origin' })
      if (r.ok) {
        const m = await r.json()
        setValues(v => ({
          ...v,
          fullNameAr: m.name || v.fullNameAr,
          phone: m.phone || v.phone,
        }))
        toast({ title: 'تمت التعبئة التلقائية' })
      }
    } catch {}
  }

  async function handleSubmit(draft: boolean) {
    if (!user) return
    if (!draft) {
      for (let s = 0; s < totalSteps - 1; s++) {
        setStep(s)
        if (!validateCurrentStep()) {
          toast({ title: 'أكمل الحقول المطلوبة', variant: 'destructive' })
          return
        }
      }
      setStep(totalSteps - 1)
    }
    if (draft) setSavingDraft(true); else setSubmitting(true)
    try {
      const formData: Record<string, unknown> = { ...values, requestType }
      const body: Record<string, unknown> = {
        serviceCode: 'LICENSE',
        city: values.governorate || city || '',
        requestType,
        draft,
        formData,
      }
      if (draftId) body.draftId = draftId

      const res = await fetch('/api/citizen/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل')
      const appId = data.id || draftId
      if (!appId) throw new Error('لم يتم حفظ الطلب')

      // Upload pending blob files
      for (const d of docs) {
        const blob = docBlobs[d.key]
        if (blob && appId) {
          const url = await uploadFile(blob, d.key, appId)
          if (url) {
            setDocUrls(prev => ({ ...prev, [d.key]: url }))
            setDocBlobs(prev => ({ ...prev, [d.key]: null }))
          } else {
            toast({ title: 'الصورة لم تحفظ، أعيدي رفعها', description: d.label, variant: 'destructive' })
          }
        }
      }

      if (draft) {
        toast({ title: 'تم حفظ المسودة' })
        setDraftId(appId)
      } else {
        let trackingNumber = data.trackingNumber || data.tracking_number || ''
        if (draftId) {
          try {
            const patchRes = await fetch('/api/citizen/requests', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'same-origin',
              body: JSON.stringify({ requestId: appId, action: 'submit_draft' }),
            })
            const patchData = await patchRes.json()
            if (patchData.ok && patchData.trackingNumber) {
              trackingNumber = patchData.trackingNumber
            }
          } catch (e) {
            console.error('submit_draft PATCH error:', e)
          }
        }
        if (!trackingNumber) {
          try {
            const r = await fetch(`/api/citizen/requests?status=all`, { credentials: 'same-origin' })
            const d = await r.json()
            const found = (d.requests || []).find((x: { id: string; trackingNumber: string }) => x.id === appId)
            if (found?.trackingNumber) trackingNumber = found.trackingNumber
          } catch {}
        }
        setSuccess({ trackingNumber, id: appId })
      }
    } catch (e) {
      toast({ title: 'خطأ', description: (e as Error).message, variant: 'destructive' })
    } finally {
      setSavingDraft(false)
      setSubmitting(false)
    }
  }

  function copyTrackingNumber() {
    if (success?.trackingNumber) {
      navigator.clipboard.writeText(success.trackingNumber)
      toast({ title: 'تم نسخ الرقم' })
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-4 space-y-3">
        <Skeleton className="h-10 w-32" />
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    )
  }

  // Draft prompt
  if (showDraftPrompt && draftId) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8 text-center space-y-4">
        <div className="bg-yellow-50 border border-yellow-300 rounded-xl p-6 space-y-3">
          <p className="text-base font-bold text-yellow-900">عندك طلب غير مكتمل، تكمله؟</p>
          <div className="flex gap-2 justify-center">
            <Button onClick={() => setShowDraftPrompt(false)} className="bg-primary">أكمل</Button>
            <Button variant="outline" className="bg-white" onClick={() => {
              fetch('/api/citizen/requests', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'same-origin',
                body: JSON.stringify({ requestId: draftId, action: 'delete_draft' }),
              }).then(() => {
                setDraftId(null)
                setShowDraftPrompt(false)
                setValues({ ...EMPTY })
                setDocUrls({})
                setDocBlobs({})
              }).catch(() => {})
            }}>ابدأ من جديد</Button>
          </div>
        </div>
      </div>
    )
  }

  // Success screen
  if (success) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8 text-center space-y-4">
        <div className="flex items-center justify-center size-20 rounded-full bg-green-100 mx-auto">
          <Check className="size-10 text-green-600" />
        </div>
        <h1 className="text-xl font-bold text-primary">تم استلام طلبك</h1>
        <div className="bg-secondary rounded-xl p-4 space-y-2">
          <p className="text-sm text-foreground">رقم التتبع</p>
          <p className="text-2xl font-mono font-bold text-accent">{success.trackingNumber}</p>
          <div className="flex gap-2 justify-center pt-2">
            <Button size="sm" variant="outline" className="bg-white" onClick={copyTrackingNumber}>
              <Copy className="size-4" /> نسخ الرقم
            </Button>
          </div>
        </div>
        <div className="bg-secondary rounded-xl p-4">
          <p className="text-sm text-foreground">حالتك: <span className="font-bold text-primary">قيد المراجعة</span></p>
          <p className="text-sm text-muted-foreground mt-1">طلبك محفوظ، تقدر ترجع له أي وقت من صفحة طلباتي</p>
        </div>
        <div className="flex gap-2 justify-center">
          <Button onClick={() => { selectRequest(success.id); setCitizenView('tracking') }} className="h-12">
            متابعة الطلب
          </Button>
          <Button variant="outline" className="h-12 bg-white" onClick={() => setCitizenView('requests')}>
            طلباتي
          </Button>
        </div>
      </div>
    )
  }

  // === Field renderer ===
  function renderField(key: keyof FormValues, label: string, opts?: { type?: string; placeholder?: string; hint?: string; inputMode?: 'text' | 'numeric' | 'tel'; options?: readonly string[]; required?: boolean }) {
    const val = values[key] || ''
    const err = errors[key]
    const required = opts?.required !== false
    if (opts?.options) {
      return (
        <div key={key} className="space-y-1.5">
          <Label htmlFor={key}>{label} {required && <span className="text-destructive">*</span>}</Label>
          <select
            id={key}
            value={val}
            onChange={(e) => setValues(v => ({ ...v, [key]: e.target.value }))}
            className="flex h-12 w-full rounded-md border border-input bg-white px-3 py-2 text-base focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">اختر</option>
            {opts.options.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
          {err && <p className="text-xs text-destructive">{err}</p>}
        </div>
      )
    }
    return (
      <div key={key} className="space-y-1.5">
        <Label htmlFor={key}>{label} {required && <span className="text-destructive">*</span>}</Label>
        <Input
          id={key}
          type={opts?.type || 'text'}
          value={val}
          onChange={(e) => setValues(v => ({ ...v, [key]: e.target.value }))}
          placeholder={opts?.placeholder}
          inputMode={opts?.inputMode}
          className={cn('h-12 text-base bg-white', err && 'border-destructive')}
        />
        {opts?.hint && <p className="text-xs text-muted-foreground">{opts.hint}</p>}
        {err && <p className="text-xs text-destructive">{err}</p>}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-4 space-y-4">
      <Button variant="ghost" onClick={() => setCitizenView('service-detail')} className="h-9 -mr-2">
        <ArrowRight className="size-4" /> رجوع
      </Button>

      {/* Header card */}
      <Card className="bg-primary text-primary-foreground border-accent/30 rounded-2xl">
        <CardContent className="p-4 space-y-3">
          <h1 className="text-lg font-bold">{svcData.title || LICENSE_SERVICE_TITLE}</h1>
          <p className="text-xs opacity-80">أكمل البيانات التالية بدقة. طلبك محفوظ تلقائياً.</p>
          <div className="flex gap-2 flex-wrap">
            <Badge className="bg-accent/20 text-accent border-accent/30"><Clock className="size-3" /> {svcData.duration || 5} أيام</Badge>
          </div>
        </CardContent>
      </Card>

      {/* Step indicator */}
      <div className="flex items-center justify-between bg-white rounded-xl p-3 border border-border">
        <span className="text-sm font-bold text-primary">{stepTitles[step]}</span>
        <div className="flex gap-1">
          {stepTitles.map((_, i) => (
            <div key={i} className={cn('h-2 rounded-full transition-all', i === step ? 'w-8 bg-accent' : i < step ? 'w-2 bg-green-500' : 'w-2 bg-border')} />
          ))}
        </div>
        <span className="text-xs text-muted-foreground">{step + 1} / {totalSteps}</span>
      </div>

      {/* Step 0: Request type */}
      {step === 0 && (
        <Card className="rounded-2xl"><CardContent className="p-4 space-y-3">
          <h2 className="text-sm font-bold text-primary">نوع الطلب</h2>
          <div className="grid grid-cols-2 gap-2">
            {REQUEST_TYPES.map(t => (
              <button
                key={t}
                type="button"
                onClick={() => setValues(v => ({ ...v, requestType: t }))}
                className={cn(
                  'p-3 rounded-xl border-2 text-sm font-bold transition',
                  requestType === t ? 'border-accent bg-accent/10 text-primary' : 'border-border bg-white hover:border-accent/60'
                )}
              >{t}</button>
            ))}
          </div>
          {errors.requestType && <p className="text-xs text-destructive">{errors.requestType}</p>}
        </CardContent></Card>
      )}

      {/* Step 1: Personal data */}
      {step === 1 && (
        <Card className="rounded-2xl"><CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-primary">البيانات الشخصية</h2>
            <Button variant="outline" size="sm" onClick={autoFill} className="h-8 bg-white">
              <Sparkles className="size-3.5" /> تعبئة تلقائية
            </Button>
          </div>
          {renderField('fullNameAr', 'الاسم الكامل', { placeholder: 'الاسم الرباعي' })}
          <div className="grid grid-cols-2 gap-3">
            {renderField('idNumber', 'رقم البطاقة', { placeholder: 'أرقام فقط', inputMode: 'numeric' })}
            {renderField('dob', 'تاريخ الميلاد', { type: 'date' })}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {renderField('gender', 'الجنس', { options: GENDERS })}
            {renderField('bloodType', 'فصيلة الدم', { options: ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'] })}
          </div>
          {renderField('phone', 'رقم الجوال', { placeholder: 'مثال: 777123456', inputMode: 'tel' })}
          {renderField('governorate', 'المدينة', { options: GOVERNORATES })}
          {needsOldLicense && renderField('oldLicenseNumber', 'رقم الرخصة القديمة', { placeholder: 'رقم الرخصة السابق', inputMode: 'numeric' })}
          {renderField('licenseClass', 'فئة الرخصة المطلوبة', { required: false, placeholder: 'مثال: 1, 2, 3' })}
          {renderField('notes', 'ملاحظات (اختياري)', { required: false, placeholder: 'أي ملاحظات إضافية' })}
        </CardContent></Card>
      )}

      {/* Step 2: Documents */}
      {step === 2 && (
        <Card className="rounded-2xl"><CardContent className="p-4 space-y-3">
          <h2 className="text-sm font-bold text-primary">المستندات المطلوبة</h2>
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-2">
            <p className="text-xs text-blue-700">كل المستندات إجبارية. الحجم الأقصى 5 ميجا.</p>
          </div>
          <div className="space-y-3">
            {docs.map(d => (
              <DocUpload
                key={d.key}
                doc={d}
                initialUrl={docUrls[d.key]}
                onChange={(url, blob) => {
                  setDocUrls(prev => ({ ...prev, [d.key]: url }))
                  setDocBlobs(prev => ({ ...prev, [d.key]: blob }))
                }}
              />
            ))}
          </div>
        </CardContent></Card>
      )}

      {/* Step 3: Review */}
      {step === 3 && (
        <Card className="rounded-2xl"><CardContent className="p-4 space-y-3">
          <h2 className="text-sm font-bold text-primary">مراجعة وإرسال</h2>
          <div className="bg-secondary rounded-xl p-3 space-y-1">
            <p className="text-sm font-bold text-primary">نوع الطلب: {requestType}</p>
            <p className="text-sm"><span className="font-bold">الاسم:</span> {values.fullNameAr || '—'}</p>
            <p className="text-sm"><span className="font-bold">الجوال:</span> {values.phone || '—'}</p>
            <p className="text-sm"><span className="font-bold">المدينة:</span> {values.governorate || '—'}</p>
            {needsOldLicense && <p className="text-sm"><span className="font-bold">رقم الرخصة القديمة:</span> {values.oldLicenseNumber || '—'}</p>}
            <div className="pt-2 border-t border-border">
              <p className="text-sm font-bold">المستندات:</p>
              {docs.map(d => (
                <p key={d.key} className="text-sm flex items-center gap-1">
                  {docUrls[d.key] ? <CheckCircle2 className="size-3.5 text-green-600" /> : <X className="size-3.5 text-muted-foreground" />}
                  {d.label}
                </p>
              ))}
            </div>
          </div>
        </CardContent></Card>
      )}

      {/* Navigation buttons */}
      <div className="grid grid-cols-3 gap-2 sticky bottom-4 z-30 bg-secondary/80 backdrop-blur-sm rounded-xl p-3 border border-border shadow-lg">
        <Button type="button" variant="outline" className="h-12 bg-white" onClick={prev} disabled={step === 0 || submitting || savingDraft}>
          <ArrowRight className="size-4" /> السابق
        </Button>
        <Button type="button" variant="outline" className="h-12 bg-white" onClick={() => handleSubmit(true)} disabled={submitting || savingDraft}>
          {savingDraft ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} مسودة
        </Button>
        {step < totalSteps - 1 ? (
          <Button type="button" className="h-12" onClick={next} disabled={submitting || savingDraft}>
            التالي <ArrowLeft className="size-4" />
          </Button>
        ) : (
          <Button type="button" className="h-12" onClick={() => handleSubmit(false)} disabled={submitting || savingDraft}>
            {submitting ? <Loader2 className="size-5 animate-spin" /> : <Send className="size-4" />} إرسال الطلب
          </Button>
        )}
      </div>
    </div>
  )
}
