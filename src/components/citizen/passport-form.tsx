'use client'

import { useEffect, useState, useRef } from 'react'
import { useAppStore } from '@/store/use-app-store'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import {
  ArrowRight, ArrowLeft, Loader2, Upload, CheckCircle2, X, Send, Save,
  FileText, Check, Sparkles,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  CITIES, PERSONAL_FIELDS, PASSPORT_FIELDS, DOC_FIELDS,
  validateField, type PassportField, type DocField,
} from '@/lib/passport-form-def'

// ===== File upload field =====
function FileUpload({
  field, onChange, requestType, initialFile,
}: {
  field: DocField
  onChange: (file: File | null) => void
  requestType: string
  initialFile?: { name: string; url: string } | null
}) {
  const [fileName, setFileName] = useState(initialFile?.name || null)
  const [fileSize, setFileSize] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(initialFile?.url || null)
  const [error, setError] = useState<string | null>(null)
  const [uploaded, setUploaded] = useState(!!initialFile)
  const inputRef = useRef<HTMLInputElement>(null)

  // Check if this field should show
  if (field.showForTypes && !field.showForTypes.includes(requestType)) return null

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null)
    const file = e.target.files?.[0] || null
    if (!file) return
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      setError('نوع الملف غير مدعوم. اختر صورة أو PDF')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('حجم الملف كبير. الحد الأقصى 5 ميجابايت')
      return
    }
    setFileName(file.name)
    setFileSize((file.size / 1024).toFixed(0) + ' KB')
    setUploaded(true)
    onChange(file)
    if (file.type.startsWith('image/')) {
      const reader = new FileReader()
      reader.onload = () => setPreview(reader.result as string)
      reader.readAsDataURL(file)
    } else {
      setPreview(null)
    }
  }

  function clearFile() {
    setFileName(null); setFileSize(null); setPreview(null)
    setError(null); setUploaded(false); onChange(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="space-y-1.5">
      <Label className="flex items-center gap-1">
        {field.label}
        {field.required && <span className="text-destructive">*</span>}
      </Label>
      <input ref={inputRef} type="file" className="hidden" onChange={handleFile} accept="image/*,application/pdf" />
      <div
        onClick={() => !uploaded && inputRef.current?.click()}
        className={cn(
          'flex items-center gap-2 p-3 rounded-xl border-2 transition cursor-pointer bg-white',
          uploaded ? 'border-green-300 bg-green-50' : 'border-dashed border-border hover:border-accent',
        )}
      >
        <div className={cn('size-9 rounded-lg flex items-center justify-center shrink-0', uploaded ? 'bg-green-100' : 'bg-primary/10')}>
          {uploaded ? <CheckCircle2 className="size-5 text-green-600" /> : <Upload className="size-5 text-primary" />}
        </div>
        <div className="flex-1 min-w-0">
          {uploaded ? (
            <div className="flex items-center gap-1.5">
              <p className="text-sm font-medium text-green-800 truncate">{fileName}</p>
              {fileSize && <span className="text-xs text-green-600 shrink-0">{fileSize}</span>}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">اضغط لاختيار ملف</p>
          )}
        </div>
        {preview && <img src={preview} alt="معاينة" className="size-10 rounded object-cover shrink-0 border border-border" />}
        {uploaded && !preview && <FileText className="size-5 text-muted-foreground shrink-0" />}
        {uploaded && (
          <button type="button" onClick={(e) => { e.stopPropagation(); clearFile() }} className="size-7 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 flex items-center justify-center shrink-0" aria-label="حذف الملف">
            <X className="size-4" />
          </button>
        )}
      </div>
      {field.note && <p className="text-xs text-muted-foreground">{field.note}</p>}
      {error && <p className="text-xs text-destructive font-medium">{error}</p>}
    </div>
  )
}

// ===== Main PassportForm =====
export function PassportForm() {
  const setCitizenView = useAppStore((s) => s.setCitizenView)
  const selectRequest = useAppStore((s) => s.selectRequest)
  const user = useAppStore((s) => s.user)
  const city = useAppStore((s) => s.city)
  const { toast } = useToast()

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [savingDraft, setSavingDraft] = useState(false)
  const [step, setStep] = useState(1)
  const [values, setValues] = useState<Record<string, string>>({})
  const [files, setFiles] = useState<Record<string, File | null>>({})
  const [existingFiles, setExistingFiles] = useState<Record<string, { name: string; url: string } | null>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [existingDraftId, setExistingDraftId] = useState<string | null>(null)
  const [showDraftPrompt, setShowDraftPrompt] = useState(false)
  const [submitted, setSubmitted] = useState<{ trackingNumber: string; id: string } | null>(null)
  const [serviceId, setServiceId] = useState<string>('')
  const [officeInfo, setOfficeInfo] = useState<{ name: string; address: string; phone: string } | null>(null)

  const TOTAL_STEPS = 4
  const requestType = values['requestType'] || 'جديد'

  // Fetch service ID and check for existing draft
  useEffect(() => {
    let active = true
    async function init() {
      setLoading(true)
      try {
        // Get passport service
        const res = await fetch('/api/services', { credentials: 'same-origin' })
        const data = await res.json()
        if (!active) return
        const svc = (data.services || []).find((s: { code?: string; name?: string }) =>
          s.code === 'PASSPORT' || (s.name || '').includes('جواز')
        )
        if (svc) setServiceId(svc.id)

        // Get office for user's city
        if (svc) {
          const officeRes = await fetch(`/api/offices?city=${encodeURIComponent(city)}`, { credentials: 'same-origin' })
          const officeData = await officeRes.json()
          const office = (officeData.offices || []).find((o: { name: string }) =>
            o.name.includes('جواز') || o.name.includes('هجرة')
          )
          if (office) {
            setOfficeInfo({
              name: office.name,
              address: office.address || 'يتم التأكيد من المكتب',
              phone: office.phone || 'يتم التأكيد من المكتب',
            })
          }
        }

        // Check for existing draft
        if (user?.id) {
          try {
            const reqsRes = await fetch('/api/citizen/requests?status=drafts', { credentials: 'same-origin' })
            if (reqsRes.ok) {
              const reqsData = await reqsRes.json()
              const draft = (reqsData.requests || []).find((r: { serviceName: string; status: string; id: string; formData: Record<string, string> }) =>
                r.status === 'draft' && (r.serviceName || '').includes('جواز')
              )
              if (draft) {
                setExistingDraftId(draft.id)
                // Restore saved data from form_data (returned as formData by the API)
                try {
                  const savedForm = draft.formData || {}
                  setValues(savedForm)
                  // Fetch saved documents
                  try {
                    const docsRes = await fetch(`/api/citizen/requests/${draft.id}/documents`, { credentials: 'same-origin' })
                    if (docsRes.ok) {
                      const docsData = await docsRes.json()
                      const savedFiles: Record<string, { name: string; url: string } | null> = {}
                      for (const doc of (docsData.documents || [])) {
                        for (const ff of DOC_FIELDS) {
                          if (doc.fileName && doc.fileName.includes(ff.key)) {
                            savedFiles[ff.key] = { name: doc.fileName, url: doc.fileUrl }
                            break
                          }
                        }
                      }
                      setExistingFiles(savedFiles)
                    }
                  } catch { /* ignore */ }
                  setShowDraftPrompt(true)
                } catch { /* ignore */ }
              }
            }
          } catch { /* ignore */ }
        }

        // Auto-fill from user profile
        if (user) {
          setValues(v => ({
            ...v,
            fullNameAr: v.fullNameAr || user.name || '',
            phone: v.phone || user.phone || '',
            residenceGov: v.residenceGov || city || 'المكلا',
          }))
        }
      } catch { /* ignore */ }
      finally { if (active) setLoading(false) }
    }
    init()
    return () => { active = false }
  }, [user, city])

  // Auto-fill button
  async function autoFill() {
    try {
      const meRes = await fetch('/api/citizen/profile', { credentials: 'same-origin' })
      if (meRes.ok) {
        const me = await meRes.json()
        setValues(v => ({
          ...v,
          fullNameAr: me.name || user?.name || v.fullNameAr || '',
          phone: me.phone || user?.phone || v.phone || '',
          idNumber: me.idNumber || v.idNumber || '',
          residenceGov: me.city || city || v.residenceGov || 'المكلا',
        }))
        toast({ title: 'تمت التعبئة التلقائية' })
      }
    } catch { /* ignore */ }
  }

  function validateStep(s: number): boolean {
    const errs: Record<string, string> = {}
    if (s === 1) {
      for (const f of PERSONAL_FIELDS) {
        const err = validateField(f, values[f.key] || '')
        if (err) errs[f.key] = err
      }
    }
    if (s === 2) {
      for (const f of PASSPORT_FIELDS) {
        if (f.showForTypes && !f.showForTypes.includes(requestType)) continue
        const err = validateField(f, values[f.key] || '')
        if (err) errs[f.key] = err
      }
    }
    if (s === 3) {
      for (const f of DOC_FIELDS) {
        if (f.showForTypes && !f.showForTypes.includes(requestType)) continue
        if (f.required) {
          if (!files[f.key] && !existingFiles[f.key]) {
            errs[f.key] = 'هذا المستند مطلوب'
          }
        }
      }
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  function nextStep() { if (validateStep(step)) setStep(s => Math.min(s + 1, TOTAL_STEPS)) }
  function prevStep() { setStep(s => Math.max(s - 1, 1)) }

  async function handleSubmit(draft: boolean) {
    if (!user) return
    if (!draft) {
      for (let s = 1; s <= 3; s++) {
        if (!validateStep(s)) { setStep(s); toast({ title: 'أكمل الحقول المطلوبة', variant: 'destructive' }); return }
      }
    }
    if (draft) setSavingDraft(true)
    else setSubmitting(true)

    try {
      const formData = new FormData()
      formData.append('serviceCode', 'PASSPORT')
      formData.append('city', values['residenceGov'] || city)
      formData.append('requestType', requestType)
      formData.append('draft', String(draft))
      formData.append('formData', JSON.stringify(values))
      if (existingDraftId) formData.append('draftId', existingDraftId)
      for (const f of DOC_FIELDS) {
        const file = files[f.key]
        if (file) formData.append(`file_${f.key}`, file, file.name)
      }

      const res = await fetch('/api/citizen/requests', {
        method: 'POST', body: formData, credentials: 'same-origin',
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل')

      if (draft) {
        toast({ title: 'تم حفظ المسودة' })
        setExistingDraftId(data.id)
      } else {
        if (existingDraftId) {
          try {
            await fetch('/api/citizen/requests', {
              method: 'PATCH', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
              body: JSON.stringify({ requestId: existingDraftId, action: 'delete_draft' }),
            })
          } catch { /* ignore */ }
        }
        setSubmitted({ trackingNumber: data.trackingNumber, id: data.id })
      }
    } catch (e) {
      toast({ title: 'خطأ', description: (e as Error).message, variant: 'destructive' })
    } finally {
      setSavingDraft(false); setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-4 space-y-3">
        <Skeleton className="h-10 w-32" /><Skeleton className="h-32 rounded-xl" /><Skeleton className="h-64 rounded-xl" />
      </div>
    )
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
                .then(() => { setExistingDraftId(null); setShowDraftPrompt(false); setExistingFiles({}); setValues({}) }).catch(() => {})
            }} className="bg-white">ابدأ من جديد</Button>
          </div>
        </div>
      </div>
    )
  }

  // Success page
  if (submitted) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8 text-center space-y-4">
        <div className="flex items-center justify-center size-20 rounded-full bg-green-100 mx-auto">
          <Check className="size-10 text-green-600" />
        </div>
        <h1 className="text-xl font-bold text-primary">تم إرسال طلبك بنجاح</h1>
        <p className="text-lg font-mono font-bold text-accent">{submitted.trackingNumber}</p>
        <div className="bg-secondary rounded-xl p-4 space-y-2">
          <p className="text-sm text-foreground">حالتك: <span className="font-bold text-primary">قيد المراجعة (20%)</span></p>
          <p className="text-sm text-muted-foreground leading-relaxed">
            انتظر مراجعة الموظف المختص، وبنرسل لك إشعار، لا تسوي شي الحين.
          </p>
        </div>
        <Button onClick={() => { selectRequest(submitted.id); setCitizenView('tracking') }} className="h-12 text-base">تتبع طلبك</Button>
      </div>
    )
  }

  const stepLabels = ['بياناتي', 'بيانات الجواز', 'الصور والمستندات', 'مراجعة']

  // Render a field — ALL editable, no readOnly
  function renderField(f: PassportField) {
    if (f.showForTypes && !f.showForTypes.includes(requestType)) return null
    const val = values[f.key] || ''
    const err = errors[f.key]

    if (f.type === 'select') {
      return (
        <div key={f.key} className="space-y-1.5">
          <Label htmlFor={f.key}>{f.label} {f.required && <span className="text-destructive">*</span>}</Label>
          <select
            id={f.key}
            value={val}
            onChange={(e) => setValues(v => ({ ...v, [f.key]: e.target.value }))}
            className="flex h-12 w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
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
          <Input
            id={f.key} type="date" value={val}
            onChange={(e) => setValues(v => ({ ...v, [f.key]: e.target.value }))}
            className="h-12 text-base bg-white"
          />
          {err && <p className="text-xs text-destructive">{err}</p>}
        </div>
      )
    }
    // Text input — fully editable
    return (
      <div key={f.key} className="space-y-1.5">
        <Label htmlFor={f.key}>{f.label} {f.required && <span className="text-destructive">*</span>}</Label>
        <Input
          id={f.key}
          value={val}
          onChange={(e) => setValues(v => ({ ...v, [f.key]: e.target.value }))}
          placeholder={f.placeholder}
          inputMode={f.inputMode}
          className="h-12 text-base bg-white"
        />
        {err && <p className="text-xs text-destructive">{err}</p>}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-4 space-y-4">
      <Button variant="ghost" onClick={() => setCitizenView('service-detail')} className="h-9 -mr-2">
        <ArrowRight className="size-4" /> رجوع
      </Button>

      {/* Header */}
      <Card className="bg-primary text-primary-foreground border-accent/30 rounded-2xl">
        <CardContent className="p-4">
          <h1 className="text-base font-bold">استمارة: جواز السفر</h1>
          <p className="text-xs opacity-80 mt-0.5">{values['residenceGov'] || city}</p>
        </CardContent>
      </Card>

      {/* Office info */}
      {officeInfo && (
        <div className="bg-accent/10 rounded-xl p-3 border border-accent/30">
          <p className="text-sm font-bold text-primary">{officeInfo.name}</p>
          <p className="text-xs text-muted-foreground mt-1">{officeInfo.address}</p>
          <p className="text-xs text-muted-foreground">الهاتف: {officeInfo.phone}</p>
        </div>
      )}
      {!officeInfo && (
        <div className="bg-secondary rounded-xl p-3">
          <p className="text-sm text-muted-foreground">عنوان مكتب الجوازات: يتم التأكيد من المكتب</p>
        </div>
      )}

      {/* Step indicator */}
      <div className="flex items-center justify-between bg-white rounded-xl p-3 border border-border">
        <span className="text-sm font-bold text-primary">الخطوة {step} من {TOTAL_STEPS}</span>
        <div className="flex gap-1">
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <div key={i} className={cn('h-2 rounded-full transition-all', i + 1 === step ? 'w-8 bg-accent' : i + 1 < step ? 'w-2 bg-green-500' : 'w-2 bg-border')} />
          ))}
        </div>
        <span className="text-xs text-muted-foreground">{stepLabels[step - 1]}</span>
      </div>

      {/* Auto-fill button */}
      {step === 1 && (
        <Button variant="outline" size="sm" onClick={autoFill} className="w-full h-9 bg-white">
          <Sparkles className="size-4" /> التعبئة التلقائية من حسابي
        </Button>
      )}

      {/* Step 1: Personal data */}
      {step === 1 && (
        <Card className="rounded-2xl">
          <CardContent className="p-4 space-y-3">
            <h2 className="text-sm font-bold text-primary">بياناتي</h2>
            {PERSONAL_FIELDS.map(renderField)}
          </CardContent>
        </Card>
      )}

      {/* Step 2: Passport data */}
      {step === 2 && (
        <Card className="rounded-2xl">
          <CardContent className="p-4 space-y-3">
            <h2 className="text-sm font-bold text-primary">بيانات الجواز</h2>
            {PASSPORT_FIELDS.map(renderField)}
          </CardContent>
        </Card>
      )}

      {/* Step 3: Documents */}
      {step === 3 && (
        <Card className="rounded-2xl">
          <CardContent className="p-4 space-y-3">
            <h2 className="text-sm font-bold text-primary">الصور والمستندات</h2>
            <div className="space-y-3">
              {DOC_FIELDS.map(ff => (
                <FileUpload
                  key={ff.key}
                  field={ff}
                  requestType={requestType}
                  onChange={(f) => setFiles(prev => ({ ...prev, [ff.key]: f }))}
                  initialFile={existingFiles[ff.key]}
                />
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 4: Review */}
      {step === 4 && (
        <Card className="rounded-2xl">
          <CardContent className="p-4 space-y-3">
            <h2 className="text-sm font-bold text-primary">مراجعة قبل الإرسال</h2>
            <div className="bg-secondary rounded-xl p-3 space-y-1">
              {[...PERSONAL_FIELDS, ...PASSPORT_FIELDS].map(f => {
                if (f.showForTypes && !f.showForTypes.includes(requestType)) return null
                return (
                  <p key={f.key} className="text-sm">
                    <span className="font-bold">{f.label}:</span> {values[f.key] || '—'}
                  </p>
                )
              })}
              <div className="pt-2 border-t border-border">
                <p className="text-sm font-bold">المستندات:</p>
                {DOC_FIELDS.map(ff => {
                  if (ff.showForTypes && !ff.showForTypes.includes(requestType)) return null
                  const hasFile = files[ff.key] || existingFiles[ff.key]
                  return (
                    <p key={ff.key} className="text-sm flex items-center gap-1">
                      {hasFile ? <CheckCircle2 className="size-3.5 text-green-600" /> : <X className="size-3.5 text-muted-foreground" />}
                      {ff.label}
                    </p>
                  )
                })}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Navigation */}
      <div className="grid grid-cols-3 gap-2 sticky bottom-4 z-30 bg-secondary/80 backdrop-blur-sm rounded-xl p-3 border border-border shadow-lg">
        <Button type="button" variant="outline" className="h-12 bg-white" onClick={prevStep} disabled={step === 1 || submitting || savingDraft}>
          <ArrowRight className="size-4" /> السابق
        </Button>
        <Button type="button" variant="outline" className="h-12 bg-white" onClick={() => handleSubmit(true)} disabled={submitting || savingDraft}>
          {savingDraft ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} مسودة
        </Button>
        {step < TOTAL_STEPS ? (
          <Button type="button" className="h-12" onClick={nextStep} disabled={submitting || savingDraft}>
            التالي <ArrowLeft className="size-4" />
          </Button>
        ) : (
          <Button type="button" className="h-12" onClick={() => handleSubmit(false)} disabled={submitting || savingDraft}>
            {submitting ? <Loader2 className="size-5 animate-spin" /> : <Send className="size-4" />} إرسال
          </Button>
        )}
      </div>
    </div>
  )
}
