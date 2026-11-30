'use client'

import { useEffect, useState, useRef } from 'react'
import { useAppStore } from '@/store/use-app-store'
import { ServiceIcon } from '@/components/shared/service-icon'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import {
  ArrowRight, ArrowLeft, Loader2, Upload, CheckCircle2, X, Send, Save,
  FileText, Check,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { SERVICE_FORMS, LICENSE_MIN_AGE, calculateAge, type ServiceFormDef, type FileField } from '@/lib/service-forms'

// ===== File upload field =====
function FileUploadField({
  field,
  onChange,
  age,
  requestType,
}: {
  field: FileField
  onChange: (file: File | null) => void
  age: number | null
  requestType: string
}) {
  const [fileName, setFileName] = useState<string | null>(null)
  const [fileSize, setFileSize] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [uploaded, setUploaded] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Check if this field should be visible
  const shouldShow = () => {
    if (field.showForTypes && field.showForTypes.length > 0) {
      if (!field.showForTypes.includes(requestType)) return false
    }
    if (field.showIfAgeLessThan !== undefined && age !== null) {
      if (age >= field.showIfAgeLessThan) return false
    }
    return true
  }

  if (!shouldShow()) return null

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
    setFileName(null)
    setFileSize(null)
    setPreview(null)
    setError(null)
    setUploaded(false)
    onChange(null)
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
          uploaded ? 'border-green-300 bg-green-50 cursor-default' : 'border-dashed border-border hover:border-accent',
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

// ===== Success page after submission =====
function SubmissionSuccess({ trackingNumber, onTrack }: { trackingNumber: string; onTrack: () => void }) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 text-center space-y-4">
      <div className="flex items-center justify-center size-20 rounded-full bg-green-100 mx-auto">
        <Check className="size-10 text-green-600" />
      </div>
      <h1 className="text-xl font-bold text-primary">تم إرسال طلبك بنجاح</h1>
      <p className="text-lg font-mono font-bold text-accent">{trackingNumber}</p>
      <div className="bg-secondary rounded-xl p-4 space-y-2">
        <p className="text-sm text-foreground">حالتك: <span className="font-bold text-primary">قيد المراجعة (20%)</span></p>
        <p className="text-sm text-muted-foreground leading-relaxed">
          انتظر مراجعة الموظف المختص، وبنرسل لك إشعار، لا تسوي شي الحين.
        </p>
      </div>
      <Button onClick={onTrack} className="h-12 text-base">
        تتبع طلبك
      </Button>
    </div>
  )
}

// ===== Main ServiceForm component =====
export function ServiceForm() {
  const selectedServiceCode = useAppStore((s) => s.selectedServiceCode)
  const city = useAppStore((s) => s.city)
  const user = useAppStore((s) => s.user)
  const setCitizenView = useAppStore((s) => s.setCitizenView)
  const selectRequest = useAppStore((s) => s.selectRequest)
  const requireAuth = useAppStore((s) => s.requireAuth)
  const { toast } = useToast()

  const [serviceTitle, setServiceTitle] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [savingDraft, setSavingDraft] = useState(false)
  const [step, setStep] = useState(1) // 1-4
  const [formDef, setFormDef] = useState<ServiceFormDef | null>(null)
  const [textValues, setTextValues] = useState<Record<string, string>>({})
  const [requestType, setRequestType] = useState('')
  const [files, setFiles] = useState<Record<string, File | null>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [dob, setDob] = useState('')
  const [existingDraft, setExistingDraft] = useState<{ id: string } | null>(null)
  const [showDraftPrompt, setShowDraftPrompt] = useState(false)
  const [submitted, setSubmitted] = useState<{ trackingNumber: string; id: string } | null>(null)
  const [serviceInactive, setServiceInactive] = useState(false)

  const TOTAL_STEPS = 4
  const age = calculateAge(dob)

  useEffect(() => {
    if (!user) {
      requireAuth('سجل دخول عشان تقدم طلبك')
    }
  }, [user, requireAuth])

  useEffect(() => {
    let active = true
    async function fetchService() {
      setLoading(true)
      try {
        const res = await fetch(`/api/services?city=${encodeURIComponent(city)}`)
        const data = await res.json()
        if (!active) return
        const svc = (data.services || []).find((s: { code?: string; name?: string; title?: string }) => {
          const code = s.code || ''
          const name = s.name || s.title || ''
          return code === selectedServiceCode || name.includes(formDef?.title || '')
        })
        if (svc) {
          setServiceTitle(svc.name || svc.title || '')
          // Check if service is inactive
          if (svc.is_active === false) {
            setServiceInactive(true)
            return
          }
        }
        const def = SERVICE_FORMS[selectedServiceCode || '']
        if (def) {
          setFormDef(def)
          setRequestType(def.requestTypes[0] || '')
          // Fetch user profile
          let idNum = ''
          let userCity = city
          let userDob = ''
          try {
            const meRes = await fetch('/api/citizen/profile', { credentials: 'same-origin' })
            if (meRes.ok) {
              const meData = await meRes.json()
              idNum = meData.idNumber || ''
              userCity = meData.city || city
            }
          } catch { /* ignore */ }
          // Fetch DOB from settings
          if (user?.id) {
            try {
              const dobRes = await fetch(`/api/citizen/profile?field=dob`, { credentials: 'same-origin' })
              if (dobRes.ok) {
                const dobData = await dobRes.json()
                userDob = dobData.dob || ''
              }
            } catch { /* ignore */ }
          }
          const initials: Record<string, string> = {}
          for (const tf of def.textFields) {
            if (tf.key === 'fullName') initials[tf.key] = user?.name || ''
            else if (tf.key === 'phone') initials[tf.key] = user?.phone || ''
            else if (tf.key === 'city') initials[tf.key] = userCity
            else if (tf.key === 'idNumber') initials[tf.key] = idNum
            else if (tf.key === 'dob') initials[tf.key] = userDob
          }
          setTextValues(initials)
          setDob(userDob)
          // Check for existing draft
          if (user?.id && svc) {
            try {
              const reqsRes = await fetch('/api/citizen/requests?status=drafts', { credentials: 'same-origin' })
              if (reqsRes.ok) {
                const reqsData = await reqsRes.json()
                const draft = (reqsData.requests || []).find((r: { serviceName: string; status: string }) =>
                  r.status === 'draft' && (r.serviceName || '').includes(svc.name || svc.title || '')
                )
                if (draft) {
                  setExistingDraft({ id: draft.id })
                  setShowDraftPrompt(true)
                }
              }
            } catch { /* ignore */ }
          }
        }
      } catch { /* ignore */ }
      finally { if (active) setLoading(false) }
    }
    if (selectedServiceCode) fetchService()
    return () => { active = false }
  }, [selectedServiceCode, city, user])

  function validateStep(currentStep: number): boolean {
    const newErrors: Record<string, string> = {}
    if (!formDef) return false

    if (currentStep === 1) {
      // Request type is always required
      if (!requestType) newErrors.requestType = 'اختر نوع الطلب'
    }
    if (currentStep === 2) {
      // Validate text fields
      for (const tf of formDef.textFields) {
        // Check if field should be shown
        if (tf.showForTypes && !tf.showForTypes.includes(requestType)) continue
        // DOB validation
        if (tf.key === 'dob') {
          if (!dob) {
            newErrors.dob = 'هذا الحقل مطلوب'
          } else if (tf.minAge !== undefined) {
            const calculatedAge = calculateAge(dob)
            if (calculatedAge !== null && calculatedAge < tf.minAge) {
              newErrors.dob = tf.ageErrorMessage || `الحد الأدنى للعمر هو ${tf.minAge} سنة`
            }
          }
          // For license type, check specific age
          if (selectedServiceCode === 'LICENSE' && tf.key === 'licenseType') {
            const lt = textValues['licenseType'] || ''
            const minAge = LICENSE_MIN_AGE[lt]
            if (minAge && age !== null && age < minAge) {
              newErrors.licenseType = `الحد الأدنى لعمر رخصة ${lt} هو ${minAge} سنة`
            }
          }
          continue
        }
        if (tf.required && !textValues[tf.key]?.trim()) {
          newErrors[tf.key] = 'هذا الحقل مطلوب'
        }
        if (tf.minWords && textValues[tf.key]) {
          const words = textValues[tf.key].trim().split(/\s+/).length
          if (words < tf.minWords) {
            newErrors[tf.key] = tf.key === 'fullName' && selectedServiceCode === 'PASSPORT'
              ? 'اكتب الاسم الرباعي'
              : `اكتب ${tf.minWords} كلمات على الأقل`
          }
        }
      }
    }
    if (currentStep === 3) {
      // Validate required files
      if (formDef.requiresDocuments) {
        for (const ff of formDef.fileFields) {
          if (ff.showForTypes && !ff.showForTypes.includes(requestType)) continue
          if (ff.showIfAgeLessThan !== undefined && age !== null && age >= ff.showIfAgeLessThan) continue
          if (ff.required) {
            // Check eitherOf
            if (ff.eitherOf && files[ff.eitherOf]) continue
            if (!files[ff.key]) {
              newErrors[ff.key] = 'هذا المستند مطلوب'
            }
          }
        }
      }
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  function nextStep() {
    if (validateStep(step)) {
      setStep(s => Math.min(s + 1, TOTAL_STEPS))
    }
  }

  function prevStep() {
    setStep(s => Math.max(s - 1, 1))
  }

  async function handleSubmit(draft: boolean) {
    if (!formDef || !user) return

    // For non-draft: validate all steps
    if (!draft) {
      // For traffic: no document validation
      if (formDef.isTrafficInquiry) {
        // Just need plate number
        if (!textValues['plateNumber']?.trim()) {
          toast({ title: 'أدخل رقم اللوحة', variant: 'destructive' })
          return
        }
      } else {
        for (let s = 1; s <= 3; s++) {
          if (!validateStep(s)) {
            setStep(s)
            toast({ title: 'أكمل الحقول المطلوبة', variant: 'destructive' })
            return
          }
        }
      }
    }

    if (draft) setSavingDraft(true)
    else setSubmitting(true)

    try {
      const formData = new FormData()
      formData.append('serviceCode', selectedServiceCode || '')
      formData.append('city', textValues['city'] || city)
      formData.append('requestType', requestType)
      formData.append('draft', String(draft))
      // Build notes as "field: value" lines
      const notesLines: string[] = []
      for (const [key, value] of Object.entries(textValues)) {
        if (value) notesLines.push(`${key}: ${value}`)
      }
      if (dob) notesLines.push(`dob: ${dob}`)
      if (requestType) notesLines.push(`نوع الطلب: ${requestType}`)
      formData.append('formData', JSON.stringify(textValues))
      formData.append('notesLines', notesLines.join('\n'))

      // Append files
      if (formDef.fileFields) {
        for (const ff of formDef.fileFields) {
          const f = files[ff.key]
          if (f) formData.append(`file_${ff.key}`, f, f.name)
        }
      }

      const res = await fetch('/api/citizen/requests', {
        method: 'POST',
        body: formData,
        credentials: 'same-origin',
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل')

      if (draft) {
        toast({ title: 'تم حفظ المسودة' })
        setExistingDraft({ id: data.id })
      } else {
        // Delete existing draft if any
        if (existingDraft) {
          try {
            await fetch('/api/citizen/requests', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'same-origin',
              body: JSON.stringify({ requestId: existingDraft.id, action: 'delete_draft' }),
            })
          } catch { /* ignore */ }
        }
        setSubmitted({ trackingNumber: data.trackingNumber, id: data.id })
      }
    } catch (e) {
      toast({ title: 'خطأ', description: (e as Error).message, variant: 'destructive' })
    } finally {
      setSavingDraft(false)
      setSubmitting(false)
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

  // Service inactive (e.g., TAX)
  if (serviceInactive || formDef?.isTax) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 text-center space-y-3">
        <Button variant="ghost" onClick={() => setCitizenView('service-detail')} className="mb-2">
          <ArrowRight className="size-4" /> رجوع
        </Button>
        <p className="text-lg font-bold text-primary">قريباً</p>
        <p className="text-sm text-muted-foreground">هذه الخدمة غير متاحة حالياً</p>
      </div>
    )
  }

  // Traffic inquiry — no form, just plate number
  if (formDef?.isTrafficInquiry) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-4 space-y-4">
        <Button variant="ghost" onClick={() => setCitizenView('service-detail')} className="h-9 -mr-2">
          <ArrowRight className="size-4" /> رجوع
        </Button>
        <Card className="bg-primary text-primary-foreground border-accent/30 rounded-2xl">
          <CardContent className="p-4">
            <h1 className="text-base font-bold">استعلام عن المخالفات</h1>
          </CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardContent className="p-4 space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="plate">رقم اللوحة <span className="text-destructive">*</span></Label>
              <Input id="plate" value={textValues['plateNumber'] || ''} onChange={(e) => setTextValues(v => ({ ...v, plateNumber: e.target.value }))} placeholder="مثال: أ ب ج 1234" className="h-12 text-base" />
            </div>
            <div className="bg-secondary rounded-lg p-3">
              <p className="text-sm text-muted-foreground">جاري الاستعلام من إدارة المرور، وبيوصلك إشعار.</p>
            </div>
            <Button onClick={() => handleSubmit(false)} disabled={submitting} className="w-full h-12">
              {submitting ? <Loader2 className="size-5 animate-spin" /> : 'استعلام'}
            </Button>
          </CardContent>
        </Card>
        {submitted && (
          <SubmissionSuccess trackingNumber={submitted.trackingNumber} onTrack={() => { selectRequest(submitted.id); setCitizenView('tracking') }} />
        )}
      </div>
    )
  }

  if (!formDef) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 text-center">
        <Button variant="ghost" onClick={() => setCitizenView('service-detail')} className="mb-2">
          <ArrowRight className="size-4" /> رجوع
        </Button>
        <p className="text-muted-foreground">لا توجد استمارة لهذه الخدمة.</p>
      </div>
    )
  }

  // Draft prompt
  if (showDraftPrompt && existingDraft) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8 text-center space-y-4">
        <div className="bg-yellow-50 border border-yellow-300 rounded-xl p-6 space-y-3">
          <p className="text-base font-bold text-yellow-900">عندك طلب غير مكتمل، تكمله؟</p>
          <div className="flex gap-2 justify-center">
            <Button onClick={() => { setShowDraftPrompt(false); setStep(1) }} className="bg-primary">
              أكمل
            </Button>
            <Button variant="outline" onClick={() => {
              // Delete draft and start fresh
              fetch('/api/citizen/requests', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'same-origin',
                body: JSON.stringify({ requestId: existingDraft.id, action: 'delete_draft' }),
              }).then(() => {
                setExistingDraft(null)
                setShowDraftPrompt(false)
              }).catch(() => { /* ignore */ })
            }} className="bg-white">
              ابدأ من جديد
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // Success page after submission
  if (submitted) {
    return (
      <SubmissionSuccess
        trackingNumber={submitted.trackingNumber}
        onTrack={() => { selectRequest(submitted.id); setCitizenView('tracking') }}
      />
    )
  }

  const stepLabels = ['نوع الطلب', 'البيانات', 'المستندات', 'مراجعة']

  return (
    <div className="mx-auto max-w-2xl px-4 py-4 space-y-4">
      <Button variant="ghost" onClick={() => setCitizenView('service-detail')} className="h-9 -mr-2">
        <ArrowRight className="size-4" /> رجوع
      </Button>

      {/* Header with service name */}
      <Card className="bg-primary text-primary-foreground border-accent/30 rounded-2xl">
        <CardContent className="p-4 flex items-center gap-3">
          <span className="flex items-center justify-center size-12 rounded-xl bg-accent/20 border border-accent/40 shrink-0">
            <ServiceIcon name="FileText" className="size-6 text-accent" />
          </span>
          <div>
            <h1 className="text-base font-bold leading-tight">استمارة: {serviceTitle}</h1>
            <p className="text-xs opacity-80 mt-0.5">{textValues['city'] || city}</p>
          </div>
        </CardContent>
      </Card>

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

      {/* Step 1: Request type */}
      {step === 1 && (
        <Card className="rounded-2xl">
          <CardContent className="p-4 space-y-3">
            <h2 className="text-sm font-bold text-primary">نوع الطلب</h2>
            <div className="grid grid-cols-2 gap-2">
              {formDef.requestTypes.map((t) => (
                <button key={t} type="button" onClick={() => setRequestType(t)} className={cn('p-3 rounded-xl border-2 text-sm font-bold transition', requestType === t ? 'border-accent bg-accent/10 text-primary' : 'border-border bg-white text-foreground hover:border-accent/60')}>
                  {t}
                </button>
              ))}
            </div>
            {errors.requestType && <p className="text-xs text-destructive">{errors.requestType}</p>}
          </CardContent>
        </Card>
      )}

      {/* Step 2: Text fields */}
      {step === 2 && (
        <Card className="rounded-2xl">
          <CardContent className="p-4 space-y-3">
            <h2 className="text-sm font-bold text-primary">البيانات الأساسية</h2>
            {formDef.textFields.map((tf) => {
              // Skip fields that shouldn't show for this request type
              if (tf.showForTypes && !tf.showForTypes.includes(requestType)) return null
              // For license type field, show as select
              if (tf.key === 'licenseType') {
                return (
                  <div key={tf.key} className="space-y-1.5">
                    <Label htmlFor={tf.key}>{tf.label} {tf.required && <span className="text-destructive">*</span>}</Label>
                    <Select value={textValues[tf.key] || ''} onValueChange={(v) => setTextValues(val => ({ ...val, licenseType: v }))}>
                      <SelectTrigger className="h-12 text-base"><SelectValue placeholder="اختر نوع الرخصة" /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(LICENSE_MIN_AGE).map(([type, minAge]) => (
                          <SelectItem key={type} value={type}>{type} (من {minAge} سنة)</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors.licenseType && <p className="text-xs text-destructive">{errors.licenseType}</p>}
                  </div>
                )
              }
              if (tf.key === 'dob') {
                return (
                  <div key={tf.key} className="space-y-1.5">
                    <Label htmlFor={tf.key}>{tf.label} {tf.required && <span className="text-destructive">*</span>}</Label>
                    <Input id={tf.key} type="date" value={dob} onChange={(e) => { setDob(e.target.value); setTextValues(val => ({ ...val, dob: e.target.value })) }} className="h-12 text-base" />
                    {errors.dob && <p className="text-xs text-destructive">{errors.dob}</p>}
                    {age !== null && <p className="text-xs text-muted-foreground">العمر: {age} سنة</p>}
                  </div>
                )
              }
              return (
                <div key={tf.key} className="space-y-1.5">
                  <Label htmlFor={tf.key}>{tf.label} {tf.required && <span className="text-destructive">*</span>}</Label>
                  <Input
                    id={tf.key}
                    value={textValues[tf.key] || ''}
                    onChange={(e) => setTextValues(val => ({ ...val, [tf.key]: e.target.value }))}
                    placeholder={tf.placeholder}
                    readOnly={tf.readonly}
                    inputMode={tf.inputMode}
                    className={cn('h-12 text-base', tf.readonly && 'bg-secondary text-muted-foreground cursor-not-allowed')}
                  />
                  {errors[tf.key] && <p className="text-xs text-destructive">{errors[tf.key]}</p>}
                </div>
              )
            })}
            {/* hasPartner field for BUSINESS */}
            {formDef.title === 'سجل تجاري' && (
              <div className="space-y-1.5">
                <Label>هل يوجد شريك؟ <span className="text-destructive">*</span></Label>
                <Select value={textValues['hasPartner'] || ''} onValueChange={(v) => setTextValues(val => ({ ...val, hasPartner: v }))}>
                  <SelectTrigger className="h-12 text-base"><SelectValue placeholder="اختر" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="لا">لا</SelectItem>
                    <SelectItem value="نعم">نعم</SelectItem>
                  </SelectContent>
                </Select>
                {errors.hasPartner && <p className="text-xs text-destructive">{errors.hasPartner}</p>}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Step 3: File uploads */}
      {step === 3 && (
        <Card className="rounded-2xl">
          <CardContent className="p-4 space-y-3">
            <h2 className="text-sm font-bold text-primary">المستندات المطلوبة</h2>
            {formDef.fileFields.length === 0 ? (
              <p className="text-sm text-muted-foreground">لا توجد مستندات مطلوبة لهذه الخدمة.</p>
            ) : (
              <div className="space-y-3">
                {formDef.fileFields.map((ff) => (
                  <FileUploadField key={ff.key} field={ff} age={age} requestType={requestType} onChange={(f) => setFiles(prev => ({ ...prev, [ff.key]: f }))} />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Step 4: Review */}
      {step === 4 && (
        <Card className="rounded-2xl">
          <CardContent className="p-4 space-y-3">
            <h2 className="text-sm font-bold text-primary">مراجعة قبل الإرسال</h2>
            <div className="bg-secondary rounded-xl p-3 space-y-1">
              <p className="text-sm"><span className="font-bold">نوع الطلب:</span> {requestType}</p>
              {formDef.textFields.map((tf) => {
                if (tf.showForTypes && !tf.showForTypes.includes(requestType)) return null
                return (
                  <p key={tf.key} className="text-sm">
                    <span className="font-bold">{tf.label}:</span> {tf.key === 'dob' ? dob : textValues[tf.key] || '—'}
                  </p>
                )
              })}
              {formDef.fileFields.length > 0 && (
                <div className="pt-2 border-t border-border">
                  <p className="text-sm font-bold">المستندات:</p>
                  {formDef.fileFields.map((ff) => {
                    const shouldShow = (!ff.showForTypes || ff.showForTypes.includes(requestType)) && (!ff.showIfAgeLessThan || (age !== null && age < ff.showIfAgeLessThan))
                    if (!shouldShow) return null
                    return (
                      <p key={ff.key} className="text-sm flex items-center gap-1">
                        {files[ff.key] ? <CheckCircle2 className="size-3.5 text-green-600" /> : <X className="size-3.5 text-muted-foreground" />}
                        {ff.label}
                      </p>
                    )
                  })}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Navigation buttons */}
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
