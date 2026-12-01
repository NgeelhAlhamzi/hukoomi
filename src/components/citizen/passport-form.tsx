'use client'

import { useEffect, useState, useRef, useCallback } from 'react'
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
  FileText, Check, Clock, Calendar, User, Sparkles, AlertCircle,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  CITIES, REQUEST_TYPES, PERSONAL_FIELDS, CHILD_FIELDS, DOC_FIELDS,
  calculateAge, validateField, type DocDef,
} from '@/lib/passport-def'

// Resize image to max 800px width, quality 70%
async function resizeImage(file: File): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        const maxW = 800
        let w = img.width, h = img.height
        if (w > maxW) { h = Math.round(h * maxW / w); w = maxW }
        canvas.width = w; canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) { reject(new Error('no ctx')); return }
        ctx.drawImage(img, 0, 0, w, h)
        canvas.toBlob((blob) => {
          if (blob) resolve(blob)
          else reject(new Error('no blob'))
        }, 'image/jpeg', 0.7)
      }
      img.onerror = reject
      img.src = e.target?.result as string
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

// Upload file to /api/upload (server saves to storage or local)
async function uploadFile(file: Blob, fieldKey: string, appId: string): Promise<string | null> {
  try {
    const formData = new FormData()
    formData.append('file', file, `${fieldKey}.jpg`)
    formData.append('fieldKey', fieldKey)
    formData.append('appId', appId)
    const res = await fetch('/api/upload', { method: 'POST', body: formData, credentials: 'same-origin' })
    const data = await res.json()
    if (data.ok && data.url) return data.url
    return null
  } catch { return null }
}

// ===== File upload component =====
function DocUpload({
  doc, requestType, onChange, initialUrl,
}: {
  doc: DocDef
  requestType: string
  onChange: (url: string | null) => void
  initialUrl?: string | null
}) {
  const [fileName, setFileName] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(initialUrl || null)
  const [uploaded, setUploaded] = useState(!!initialUrl)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  if (doc.showForTypes && !doc.showForTypes.includes(requestType)) return null

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null)
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      setError('نوع الملف غير مدعوم. اختر صورة أو PDF'); return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('حجم الملف كبير. الحد الأقصى 5 ميجابايت'); return
    }
    setUploading(true)
    try {
      // Resize if image
      let blob: Blob = file
      if (file.type.startsWith('image/')) {
        blob = await resizeImage(file)
      }
      const url = URL.createObjectURL(blob)
      setPreview(url)
      setFileName(file.name)
      setUploaded(true)
      // The actual upload happens when the form is submitted
      onChange(url) // temporary local URL, will be replaced with server URL on submit
    } catch {
      setError('فشل معالجة الصورة')
    } finally {
      setUploading(false)
    }
  }

  function clearFile() {
    setFileName(null); setPreview(null); setError(null); setUploaded(false); onChange(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="space-y-1.5">
      <Label className="flex items-center gap-1">
        {doc.label}
        {doc.required && <span className="text-destructive">*</span>}
      </Label>
      {doc.note && <p className="text-xs text-blue-600 flex items-center gap-1"><AlertCircle className="size-3" />{doc.note}</p>}
      <input ref={inputRef} type="file" className="hidden" onChange={handleFile} accept="image/*,application/pdf" />
      <div
        onClick={() => !uploaded && !uploading && inputRef.current?.click()}
        className={cn(
          'flex items-center gap-2 p-3 rounded-xl border-2 transition bg-white',
          uploaded ? 'border-green-300 bg-green-50' : 'border-dashed border-border hover:border-accent cursor-pointer',
        )}
      >
        <div className={cn('size-9 rounded-lg flex items-center justify-center shrink-0', uploaded ? 'bg-green-100' : 'bg-primary/10')}>
          {uploading ? <Loader2 className="size-5 text-primary animate-spin" />
           : uploaded ? <CheckCircle2 className="size-5 text-green-600" />
           : <Upload className="size-5 text-primary" />}
        </div>
        <div className="flex-1 min-w-0">
          {uploaded ? <p className="text-sm font-medium text-green-800 truncate">{fileName || 'تم الرفع'}</p>
                    : <p className="text-sm text-muted-foreground">اضغط لاختيار ملف</p>}
        </div>
        {preview && <img src={preview} alt="معاينة" className="size-10 rounded object-cover shrink-0 border border-border" />}
        {uploaded && !preview && <FileText className="size-5 text-muted-foreground shrink-0" />}
        {uploaded && !uploading && (
          <button type="button" onClick={(e) => { e.stopPropagation(); clearFile() }}
            className="size-7 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 flex items-center justify-center shrink-0" aria-label="حذف">
            <X className="size-4" />
          </button>
        )}
      </div>
      {error && <p className="text-xs text-destructive font-medium">{error}</p>}
    </div>
  )
}

// ===== Main component =====
export function PassportForm() {
  const setCitizenView = useAppStore((s) => s.setCitizenView)
  const selectRequest = useAppStore((s) => s.selectRequest)
  const user = useAppStore((s) => s.user)
  const city = useAppStore((s) => s.city)
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [savingDraft, setSavingDraft] = useState(false)
  const [step, setStep] = useState(0)
  const [values, setValues] = useState<Record<string, string>>({})
  const [docUrls, setDocUrls] = useState<Record<string, string | null>>({})
  const [docFiles, setDocFiles] = useState<Record<string, File | null>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [existingDraftId, setExistingDraftId] = useState<string | null>(null)
  const [showDraftPrompt, setShowDraftPrompt] = useState(false)
  const [submitted, setSubmitted] = useState<{ trackingNumber: string; id: string } | null>(null)
  const [serviceData, setServiceData] = useState<{ price: number | null; duration: number | null; title: string }>({ price: null, duration: null, title: '' })

  const requestType = values['requestType'] || ''
  const dob = values['dob'] || ''
  const age = calculateAge(dob)
  const showChildStep = age !== null && age < 16
  const TOTAL_STEPS = showChildStep ? 5 : 4 // 0,1,(2),3,4

  // Adjust step numbering when child step is hidden
  const actualSteps = showChildStep
    ? [0, 1, 2, 3, 4]
    : [0, 1, 3, 4] // skip step 2

  const currentStepIndex = actualSteps.indexOf(step)

  // Init: fetch service + check existing draft
  useEffect(() => {
    let active = true
    async function init() {
      setLoading(true)
      try {
        const res = await fetch('/api/services', { credentials: 'same-origin' })
        const data = await res.json()
        if (!active) return
        const svc = (data.services || []).find((s: { code?: string; name?: string }) =>
          s.code === 'PASSPORT' || (s.name || '').includes('جواز')
        )
        if (svc) {
          setServiceData({ price: svc.priceNumber || svc.price, duration: svc.duration_days, title: svc.name || svc.title })
        }
        // Auto-fill from user
        if (user) {
          setValues(v => ({ ...v, fullNameAr: v.fullNameAr || user.name || '', phone: v.phone || user.phone || '', city: v.city || city || 'المكلا' }))
        }
        // Check existing draft
        if (user?.id) {
          try {
            const reqsRes = await fetch('/api/citizen/requests?status=drafts', { credentials: 'same-origin' })
            if (reqsRes.ok) {
              const reqsData = await reqsRes.json()
              const draft = (reqsData.requests || []).find((r: { serviceName: string; status: string; formData: Record<string, string> }) =>
                r.status === 'draft' && (r.serviceName || '').includes('جواز')
              )
              if (draft) {
                setExistingDraftId(draft.id)
                const fd = draft.formData || {}
                setValues(fd as Record<string, string>)
                // Load saved documents from form_data
                const savedDocs = (fd.documents || {}) as Record<string, string>
                const urls: Record<string, string | null> = {}
                for (const doc of DOC_FIELDS) {
                  if (savedDocs[doc.key]) urls[doc.key] = savedDocs[doc.key]
                }
                setDocUrls(urls)
                setShowDraftPrompt(true)
              }
            }
          } catch { /* ignore */ }
        }
      } catch { /* ignore */ }
      finally { if (active) setLoading(false) }
    }
    init()
    return () => { active = false }
  }, [user, city])

  // Auto-fill
  const autoFill = useCallback(async () => {
    try {
      const meRes = await fetch('/api/citizen/profile', { credentials: 'same-origin' })
      if (meRes.ok) {
        const me = await meRes.json()
        setValues(v => ({ ...v, fullNameAr: me.name || v.fullNameAr, phone: me.phone || v.phone, idNumber: me.idNumber || v.idNumber, city: me.city || v.city }))
        toast({ title: 'تمت التعبئة التلقائية' })
      }
    } catch { /* ignore */ }
  }, [toast])

  function validateCurrentStep(): boolean {
    const errs: Record<string, string> = {}
    if (step === 0) {
      if (!requestType) errs.requestType = 'اختر نوع الطلب'
    }
    if (step === 1) {
      for (const f of PERSONAL_FIELDS) {
        const err = validateField(f.key, values[f.key] || '', f.required)
        if (err) errs[f.key] = err
      }
    }
    if (step === 2 && showChildStep) {
      for (const f of CHILD_FIELDS) {
        const err = validateField(f.key, values[f.key] || '', f.required)
        if (err) errs[f.key] = err
      }
    }
    if (step === 3) {
      for (const d of DOC_FIELDS) {
        if (d.showForTypes && !d.showForTypes.includes(requestType)) continue
        if (d.required && !docUrls[d.key]) {
          errs[d.key] = 'هذا المستند مطلوب'
        }
      }
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  function nextStep() {
    if (validateCurrentStep()) {
      const nextIdx = currentStepIndex + 1
      if (nextIdx < actualSteps.length) setStep(actualSteps[nextIdx])
    }
  }
  function prevStep() { const prevIdx = currentStepIndex - 1; if (prevIdx >= 0) setStep(actualSteps[prevIdx]) }

  // Submit (draft or final)
  async function handleSubmit(draft: boolean) {
    if (!user) return
    if (!draft) {
      // Validate all steps
      for (const s of actualSteps.slice(0, -1)) {
        setStep(s)
        if (!validateCurrentStep()) { toast({ title: 'أكمل الحقول المطلوبة', variant: 'destructive' }); return }
      }
      // Make sure we're on review step for UX
      setStep(4)
    }
    if (draft) setSavingDraft(true)
    else setSubmitting(true)

    try {
      // Build form_data — includes all field values + documents URLs
      const formData: Record<string, unknown> = { ...values, requestType }
      // Upload files that are local blobs (start with "blob:")
      const finalDocUrls: Record<string, string> = {}
      for (const d of DOC_FIELDS) {
        const url = docUrls[d.key]
        if (url && url.startsWith('blob:')) {
          // Need to upload — but we need appId first
          // For drafts, we'll save local URLs and upload on final submit
          if (draft) {
            finalDocUrls[d.key] = url // temporary
          } else {
            // Upload now
            const file = docFiles[d.key]
            if (file && existingDraftId) {
              const uploadedUrl = await uploadFile(file, d.key, existingDraftId)
              finalDocUrls[d.key] = uploadedUrl || url
            } else if (file) {
              // No appId yet — will be handled after insert
              finalDocUrls[d.key] = url
            } else {
              finalDocUrls[d.key] = url
            }
          }
        } else if (url) {
          finalDocUrls[d.key] = url
        }
      }
      formData.documents = finalDocUrls

      const body = {
        serviceCode: 'PASSPORT',
        city: values['city'] || city,
        requestType,
        draft,
        formData,
        draftId: existingDraftId,
      }

      const res = await fetch('/api/citizen/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل الإرسال')

      if (draft) {
        toast({ title: 'تم حفظ المسودة' })
        setExistingDraftId(data.id)
        // Upload any pending files
        for (const d of DOC_FIELDS) {
          const file = docFiles[d.key]
          if (file && data.id) {
            const url = await uploadFile(file, d.key, data.id)
            if (url) {
              setDocUrls(prev => ({ ...prev, [d.key]: url }))
              setDocFiles(prev => ({ ...prev, [d.key]: null }))
            }
          }
        }
      } else {
        // Upload files for the submitted request
        if (data.id) {
          for (const d of DOC_FIELDS) {
            const file = docFiles[d.key]
            if (file) {
              await uploadFile(file, d.key, data.id)
            }
          }
        }
        // Delete old draft if any
        if (existingDraftId) {
          try {
            await fetch('/api/citizen/requests', {
              method: 'PATCH', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
              body: JSON.stringify({ requestId: existingDraftId, action: 'delete_draft' }),
            })
          } catch { /* ignore */ }
        }
        // Take tracking number from the response — the DB trigger generated it
        const trackingNumber = data.trackingNumber || data.tracking_number || ''
        setSubmitted({ trackingNumber, id: data.id })
      }
    } catch (e) {
      toast({ title: 'خطأ', description: (e as Error).message, variant: 'destructive' })
    } finally {
      setSavingDraft(false); setSubmitting(false)
    }
  }

  if (loading) {
    return <div className="mx-auto max-w-2xl px-4 py-4 space-y-3"><Skeleton className="h-10 w-32" /><Skeleton className="h-32 rounded-xl" /><Skeleton className="h-64 rounded-xl" /></div>
  }

  // Draft prompt
  if (showDraftPrompt && existingDraftId) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8 text-center space-y-4">
        <div className="bg-yellow-50 border border-yellow-300 rounded-xl p-6 space-y-3">
          <p className="text-base font-bold text-yellow-900">عندك طلب غير مكتمل، تكمله؟</p>
          <div className="flex gap-2 justify-center">
            <Button onClick={() => setShowDraftPrompt(false)} className="bg-primary">أكمل</Button>
            <Button variant="outline" onClick={() => {
              fetch('/api/citizen/requests', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ requestId: existingDraftId, action: 'delete_draft' }) })
                .then(() => { setExistingDraftId(null); setShowDraftPrompt(false); setValues({}); setDocUrls({}) }).catch(() => {})
            }} className="bg-white">ابدأ من جديد</Button>
          </div>
        </div>
      </div>
    )
  }

  // Success
  if (submitted) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8 text-center space-y-4">
        <div className="flex items-center justify-center size-20 rounded-full bg-green-100 mx-auto"><Check className="size-10 text-green-600" /></div>
        <h1 className="text-xl font-bold text-primary">تم استلام طلبك</h1>
        <p className="text-lg font-mono font-bold text-accent">{submitted.trackingNumber}</p>
        <div className="bg-secondary rounded-xl p-4">
          <p className="text-sm text-foreground">حالتك: <span className="font-bold text-primary">بانتظار المراجعة</span></p>
          <p className="text-sm text-muted-foreground mt-1">طلبك محفوظ، تقدر ترجع له أي وقت</p>
        </div>
        <Button onClick={() => { selectRequest(submitted.id); setCitizenView('tracking') }} className="h-12">تتبع طلبي</Button>
      </div>
    )
  }

  const stepTitles = showChildStep
    ? ['نوع الطلب', 'معلوماتي', 'بيانات الولي', 'المستندات', 'مراجعة']
    : ['نوع الطلب', 'معلوماتي', 'المستندات', 'مراجعة']

  // Render field
  function renderField(f: { key: string; label: string; required: boolean; type: string; placeholder?: string; inputMode?: string; options?: readonly string[]; hint?: string }) {
    const val = values[f.key] || ''
    const err = errors[f.key]
    if (f.type === 'select') {
      return (
        <div key={f.key} className="space-y-1.5">
          <Label htmlFor={f.key}>{f.label} {f.required && <span className="text-destructive">*</span>}</Label>
          <select id={f.key} value={val} onChange={(e) => setValues(v => ({ ...v, [f.key]: e.target.value }))}
            className="flex h-12 w-full rounded-md border border-input bg-white px-3 py-2 text-base focus-visible:ring-2 focus-visible:ring-ring">
            <option value="">اختر</option>
            {f.options?.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
          {err && <p className="text-xs text-destructive">{err}</p>}
        </div>
      )
    }
    if (f.type === 'date') {
      return (
        <div key={f.key} className="space-y-1.5">
          <Label htmlFor={f.key}>{f.label} {f.required && <span className="text-destructive">*</span>}</Label>
          <Input id={f.key} type="date" value={val} onChange={(e) => setValues(v => ({ ...v, [f.key]: e.target.value }))} className="h-12 text-base bg-white" />
          {err && <p className="text-xs text-destructive">{err}</p>}
        </div>
      )
    }
    return (
      <div key={f.key} className="space-y-1.5">
        <Label htmlFor={f.key}>{f.label} {f.required && <span className="text-destructive">*</span>}</Label>
        <Input id={f.key} value={val} onChange={(e) => setValues(v => ({ ...v, [f.key]: e.target.value }))} placeholder={f.placeholder} inputMode={f.inputMode as 'text' | 'numeric' | 'tel' | 'email' | undefined}
          className={cn('h-12 text-base bg-white', err && 'border-destructive')} />
        {f.hint && <p className="text-xs text-muted-foreground">{f.hint}</p>}
        {err && <p className="text-xs text-destructive">{err}</p>}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-4 space-y-4">
      <Button variant="ghost" onClick={() => setCitizenView('service-detail')} className="h-9 -mr-2"><ArrowRight className="size-4" /> رجوع</Button>

      {/* Header */}
      <Card className="bg-primary text-primary-foreground border-accent/30 rounded-2xl">
        <CardContent className="p-4 space-y-3">
          <h1 className="text-lg font-bold">{serviceData.title || 'إصدار جواز سفر'}</h1>
          <p className="text-xs opacity-80">جوازك يوصلك خلال {serviceData.duration || 7} أيام، وطلبك محفوظ</p>
          <div className="flex gap-2 flex-wrap">
            <Badge className="bg-accent/20 text-accent border-accent/30"><Clock className="size-3" /> {serviceData.duration || 7} أيام</Badge>
            <Badge className="bg-accent/20 text-accent border-accent/30"><Calendar className="size-3" /> 6 سنوات صلاحية</Badge>
            <Badge className="bg-accent/20 text-accent border-accent/30"><User className="size-3" /> حضور مرة واحدة</Badge>
          </div>
        </CardContent>
      </Card>

      {/* Step indicator */}
      <div className="flex items-center justify-between bg-white rounded-xl p-3 border border-border">
        <span className="text-sm font-bold text-primary">{stepTitles[currentStepIndex] || ''}</span>
        <div className="flex gap-1">
          {actualSteps.map((s, i) => (
            <div key={s} className={cn('h-2 rounded-full transition-all', i === currentStepIndex ? 'w-8 bg-accent' : i < currentStepIndex ? 'w-2 bg-green-500' : 'w-2 bg-border')} />
          ))}
        </div>
        <span className="text-xs text-muted-foreground">{currentStepIndex + 1} / {actualSteps.length}</span>
      </div>

      {/* "طلبك محفوظ" banner */}
      <div className="bg-green-50 border border-green-200 rounded-lg p-2 text-center">
        <p className="text-xs text-green-700">طلبك محفوظ، تقدر ترجع له أي وقت</p>
      </div>

      {/* Auto-fill on step 1 */}
      {step === 1 && <Button variant="outline" size="sm" onClick={autoFill} className="w-full h-9 bg-white"><Sparkles className="size-4" /> التعبئة التلقائية من حسابي</Button>}

      {/* Step 0: Request type */}
      {step === 0 && (
        <Card className="rounded-2xl"><CardContent className="p-4 space-y-3">
          <h2 className="text-sm font-bold text-primary">نوع الطلب</h2>
          <div className="grid grid-cols-2 gap-2">
            {REQUEST_TYPES.map(t => (
              <button key={t} type="button" onClick={() => setValues(v => ({ ...v, requestType: t }))}
                className={cn('p-3 rounded-xl border-2 text-sm font-bold transition', requestType === t ? 'border-accent bg-accent/10 text-primary' : 'border-border bg-white hover:border-accent/60')}>
                {t}
              </button>
            ))}
          </div>
          {errors.requestType && <p className="text-xs text-destructive">{errors.requestType}</p>}
        </CardContent></Card>
      )}

      {/* Step 1: Personal info */}
      {step === 1 && (
        <Card className="rounded-2xl"><CardContent className="p-4 space-y-3">
          <h2 className="text-sm font-bold text-primary">معلوماتي</h2>
          {PERSONAL_FIELDS.map(renderField)}
          {age !== null && <p className="text-xs text-muted-foreground">العمر: {age} سنة</p>}
        </CardContent></Card>
      )}

      {/* Step 2: Child/parent (conditional) */}
      {step === 2 && showChildStep && (
        <Card className="rounded-2xl"><CardContent className="p-4 space-y-3">
          <h2 className="text-sm font-bold text-primary">بيانات الولي</h2>
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-2">
            <p className="text-xs text-blue-700">لازم حضور الولي مع الطفل</p>
          </div>
          {CHILD_FIELDS.map(renderField)}
        </CardContent></Card>
      )}

      {/* Step 3: Documents */}
      {step === 3 && (
        <Card className="rounded-2xl"><CardContent className="p-4 space-y-3">
          <h2 className="text-sm font-bold text-primary">المستندات</h2>
          <div className="space-y-3">
            {DOC_FIELDS.map(d => (
              <DocUpload key={d.key} doc={d} requestType={requestType}
                onChange={(url) => {
                  setDocUrls(prev => ({ ...prev, [d.key]: url }))
                  // Store the file for later upload
                  if (url && url.startsWith('blob:')) {
                    // The blob URL was created from a resized image, we can fetch it
                    fetch(url).then(r => r.blob()).then(b => {
                      const f = new File([b], `${d.key}.jpg`, { type: 'image/jpeg' })
                      setDocFiles(prev => ({ ...prev, [d.key]: f }))
                    }).catch(() => {})
                  }
                }}
                initialUrl={docUrls[d.key]}
              />
            ))}
          </div>
        </CardContent></Card>
      )}

      {/* Step 4: Review */}
      {step === 4 && (
        <Card className="rounded-2xl"><CardContent className="p-4 space-y-3">
          <h2 className="text-sm font-bold text-primary">مراجعة قبل الإرسال</h2>
          <div className="bg-secondary rounded-xl p-3 space-y-1">
            <p className="text-sm font-bold text-primary">نوع الطلب: {requestType}</p>
            {PERSONAL_FIELDS.map(f => <p key={f.key} className="text-sm"><span className="font-bold">{f.label}:</span> {values[f.key] || '—'}</p>)}
            {showChildStep && CHILD_FIELDS.map(f => <p key={f.key} className="text-sm"><span className="font-bold">{f.label}:</span> {values[f.key] || '—'}</p>)}
            <div className="pt-2 border-t border-border">
              <p className="text-sm font-bold">المستندات:</p>
              {DOC_FIELDS.filter(d => !d.showForTypes || d.showForTypes.includes(requestType)).map(d => (
                <p key={d.key} className="text-sm flex items-center gap-1">
                  {docUrls[d.key] ? <CheckCircle2 className="size-3.5 text-green-600" /> : <X className="size-3.5 text-muted-foreground" />}{d.label}
                </p>
              ))}
            </div>
            <div className="pt-2 border-t border-border">
              <p className="text-sm"><span className="font-bold">الرسوم:</span> {serviceData.price && serviceData.price > 0 ? `${serviceData.price} ريال` : 'يتم التأكيد من المكتب'}</p>
              <p className="text-sm"><span className="font-bold">المدة:</span> {serviceData.duration || 7} أيام</p>
            </div>
          </div>
        </CardContent></Card>
      )}

      {/* Navigation */}
      <div className="grid grid-cols-3 gap-2 sticky bottom-4 z-30 bg-secondary/80 backdrop-blur-sm rounded-xl p-3 border border-border shadow-lg">
        <Button type="button" variant="outline" className="h-12 bg-white" onClick={prevStep} disabled={currentStepIndex === 0 || submitting || savingDraft}><ArrowRight className="size-4" /> السابق</Button>
        <Button type="button" variant="outline" className="h-12 bg-white" onClick={() => handleSubmit(true)} disabled={submitting || savingDraft}>{savingDraft ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} مسودة</Button>
        {currentStepIndex < actualSteps.length - 1 ? (
          <Button type="button" className="h-12" onClick={nextStep} disabled={submitting || savingDraft}>التالي <ArrowLeft className="size-4" /></Button>
        ) : (
          <Button type="button" className="h-12" onClick={() => handleSubmit(false)} disabled={submitting || savingDraft}>{submitting ? <Loader2 className="size-5 animate-spin" /> : 'إرسال الطلب'}</Button>
        )}
      </div>
    </div>
  )
}
