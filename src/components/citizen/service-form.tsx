'use client'

import { useEffect, useState, useRef } from 'react'
import { useAppStore } from '@/store/use-app-store'
import type { ServiceDTO } from '@/lib/types'
import { ServiceIcon } from '@/components/shared/service-icon'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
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
  ArrowRight, Loader2, Upload, FileCheck2, X, Send, Save,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// Field definitions per service
type FileField = { key: string; label: string; required: boolean }
type TextField = { key: string; label: string; required?: boolean; placeholder?: string; readonly?: boolean }

type ServiceFormDef = {
  textFields: TextField[]
  requestTypes: string[]
  fileFields: FileField[]
}

const FORM_DEFS: Record<string, ServiceFormDef> = {
  PASSPORT: {
    textFields: [
      { key: 'fullName', label: 'الاسم الثلاثي', required: true, placeholder: 'يُعبأ تلقائياً', readonly: true },
      { key: 'idNumber', label: 'رقم الهوية', required: true },
      { key: 'phone', label: 'رقم الجوال', required: true },
      { key: 'city', label: 'المدينة', required: true, readonly: true },
    ],
    requestTypes: ['جديد', 'تجديد', 'بدل فاقد'],
    fileFields: [
      { key: 'idCardImage', label: 'صورة البطاقة الشخصية', required: true },
      { key: 'oldPassport', label: 'الجواز القديم', required: false },
      { key: 'photos4x6', label: 'صورتين 4x6 خلفية بيضاء', required: true },
      { key: 'taxCertificate', label: 'سند الضرائب', required: true },
    ],
  },
  'ID-CARD': {
    textFields: [
      { key: 'fullName', label: 'الاسم', required: true, placeholder: 'يُعبأ تلقائياً', readonly: true },
      { key: 'idNumber', label: 'رقم الهوية', required: true },
      { key: 'city', label: 'المدينة', required: true, readonly: true },
    ],
    requestTypes: ['أول مرة', 'تجديد', 'بدل فاقد', 'بدل تالف'],
    fileFields: [
      { key: 'birthCertificate', label: 'شهادة الميلاد', required: true },
      { key: 'bloodType', label: 'شهادة فصيلة الدم', required: true },
      { key: 'schoolCertificates', label: 'الشهادات المدرسية', required: true },
    ],
  },
  BUSINESS: {
    textFields: [
      { key: 'shopName', label: 'اسم المحل', required: true, placeholder: 'مثال: محل البركة' },
      { key: 'activityType', label: 'نوع النشاط', required: true, placeholder: 'مثال: بقالة' },
      { key: 'shopAddress', label: 'عنوان المحل', required: true, placeholder: 'مثال: المكلا - شارع 22' },
    ],
    requestTypes: ['فتح محل', 'تجديد سجل', 'تعديل سجل', 'إلغاء سجل'],
    fileFields: [
      { key: 'idCardImage', label: 'البطاقة الشخصية', required: true },
      { key: 'rentContract', label: 'عقد إيجار المحل', required: true },
      { key: 'shopPhoto', label: 'صورة المحل', required: true },
      { key: 'taxCertificate', label: 'سند الضرائب', required: true },
    ],
  },
  LICENSE: {
    textFields: [
      { key: 'fullName', label: 'الاسم', required: true, placeholder: 'يُعبأ تلقائياً', readonly: true },
      { key: 'idNumber', label: 'رقم الهوية', required: true },
      { key: 'city', label: 'المدينة', required: true, readonly: true },
    ],
    requestTypes: ['جديدة', 'تجديد', 'بدل فاقد', 'إضافة فئة'],
    fileFields: [
      { key: 'idCardImage', label: 'البطاقة الشخصية', required: true },
      { key: 'oldLicense', label: 'الرخصة القديمة', required: false },
      { key: 'eyeTest', label: 'فحص النظر', required: true },
      { key: 'photos', label: 'صورتين', required: true },
    ],
  },
  TRAFFIC: {
    textFields: [
      { key: 'plateNumber', label: 'رقم اللوحة', required: true, placeholder: 'مثال: أ ب ج 1234' },
    ],
    requestTypes: ['استعلام عن المخالفات', 'دفع المخالفة', 'اعتراض على مخالفة'],
    fileFields: [],
  },
  TAX: {
    textFields: [
      { key: 'shopName', label: 'اسم المحل / الشركة', required: true, placeholder: 'مثال: محل البركة' },
      { key: 'activityType', label: 'نوع النشاط', required: true, placeholder: 'مثال: بقالة' },
      { key: 'commercialRecord', label: 'رقم السجل التجاري', required: true, placeholder: 'مثال: 12345' },
      { key: 'taxFileNumber', label: 'رقم الملف الضريبي', required: true, placeholder: 'مثال: 67890' },
      { key: 'city', label: 'المدينة', required: true, readonly: true },
      { key: 'amount', label: 'المبلغ - يتم التأكيد من المكتب', required: false, placeholder: 'يتم التأكيد من المكتب', readonly: true },
    ],
    requestTypes: ['سداد ضرائب', 'تجديد سجل'],
    fileFields: [
      { key: 'commercialRecordImage', label: 'صورة السجل التجاري', required: true },
      { key: 'idCardImage', label: 'صورة البطاقة', required: true },
    ],
  },
}

function FileUploadField({
  field,
  onChange,
}: {
  field: FileField
  onChange: (file: File | null) => void
}) {
  const [fileName, setFileName] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null)
    const file = e.target.files?.[0] || null
    if (!file) return
    // Validate type
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      setError('نوع الملف غير مدعوم. اختر صورة أو PDF')
      return
    }
    // Validate size (10MB max)
    if (file.size > 10 * 1024 * 1024) {
      setError('حجم الملف كبير. الحد الأقصى 10 ميجابايت')
      return
    }
    setFileName(file.name)
    onChange(file)
    // Preview for images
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
    setPreview(null)
    setError(null)
    onChange(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div className="space-y-1.5">
      <Label className="flex items-center gap-1">
        {field.label}
        {field.required && <span className="text-destructive">*</span>}
      </Label>

      {/* Hidden input - triggered by button click */}
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        onChange={handleFile}
        accept="image/*,application/pdf"
      />

      {/* Upload area */}
      <div
        onClick={() => inputRef.current?.click()}
        className="flex items-center gap-2 p-3 rounded-xl border-2 border-dashed border-border hover:border-accent cursor-pointer transition bg-white"
      >
        <div className="size-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
          {fileName ? <FileCheck2 className="size-5 text-green-600" /> : <Upload className="size-5 text-primary" />}
        </div>
        <div className="flex-1 min-w-0">
          <p className={cn('text-sm font-medium truncate', fileName ? 'text-foreground' : 'text-muted-foreground')}>
            {fileName || 'اضغط لاختيار ملف'}
          </p>
        </div>
        {fileName && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); clearFile() }}
            className="size-7 rounded-full bg-destructive/10 text-destructive flex items-center justify-center shrink-0 hover:bg-destructive hover:text-white transition"
            aria-label="حذف الملف"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Image preview */}
      {preview && (
        <div className="mt-2 relative">
          <img src={preview} alt="معاينة" className="max-h-32 rounded-lg border border-border object-contain" />
          <button
            type="button"
            onClick={clearFile}
            className="absolute top-1 left-1 size-6 rounded-full bg-destructive text-white flex items-center justify-center text-xs"
            aria-label="حذف"
          >
            <X className="size-3" />
          </button>
        </div>
      )}

      {/* Error message */}
      {error && (
        <p className="text-xs text-destructive font-medium">{error}</p>
      )}
    </div>
  )
}

export function ServiceForm() {
  const selectedServiceCode = useAppStore((s) => s.selectedServiceCode)
  const city = useAppStore((s) => s.city)
  const user = useAppStore((s) => s.user)
  const setCitizenView = useAppStore((s) => s.setCitizenView)
  const selectRequest = useAppStore((s) => s.selectRequest)
  const requireAuth = useAppStore((s) => s.requireAuth)
  const { toast } = useToast()

  const [service, setService] = useState<ServiceDTO | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [textValues, setTextValues] = useState<Record<string, string>>({})
  const [requestType, setRequestType] = useState<string>('')
  const [files, setFiles] = useState<Record<string, File | null>>({})

  useEffect(() => {
    // Require auth to fill form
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
        const svc = (data.services || []).find((s: ServiceDTO) => s.code === selectedServiceCode)
        setService(svc || null)
        if (svc) {
          const def = FORM_DEFS[svc.code]
          if (def) {
            // prefill from user
            const initials: Record<string, string> = {}
            for (const tf of def.textFields) {
              if (tf.key === 'fullName') initials[tf.key] = user?.name || ''
              else if (tf.key === 'phone') initials[tf.key] = user?.phone || ''
              else if (tf.key === 'city') initials[tf.key] = city
              else if (tf.key === 'idNumber') initials[tf.key] = user?.idNumber || ''
            }
            setTextValues(initials)
            setRequestType(def.requestTypes[0] || '')
          }
        }
      } catch {
        // ignore
      } finally {
        if (active) setLoading(false)
      }
    }
    if (selectedServiceCode) fetchService()
    return () => { active = false }
  }, [selectedServiceCode, city, user])

  async function handleSubmit(draft: boolean) {
    if (!service || !user) return
    const def = FORM_DEFS[service.code]
    if (!def) return

    // validate required text fields
    for (const tf of def.textFields) {
      if (tf.required && !textValues[tf.key]?.trim()) {
        toast({ title: 'أكمل الحقول المطلوبة', description: tf.label, variant: 'destructive' })
        return
      }
    }
    // validate required files (not for drafts)
    if (!draft) {
      for (const ff of def.fileFields) {
        if (ff.required && !files[ff.key]) {
          toast({ title: 'أكمل رفع الملفات المطلوبة', description: ff.label, variant: 'destructive' })
          return
        }
      }
    }

    setSubmitting(true)
    try {
      const formData = new FormData()
      formData.append('serviceCode', service.code)
      formData.append('city', textValues['city'] || city)
      formData.append('requestType', requestType)
      formData.append('draft', String(draft))
      formData.append('formData', JSON.stringify(textValues))
      // attach files
      for (const ff of def.fileFields) {
        const f = files[ff.key]
        if (f) formData.append(`file_${ff.key}`, f, f.name)
      }

      const res = await fetch('/api/citizen/requests', {
        method: 'POST',
        body: formData,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل إرسال الطلب')

      if (draft) {
        toast({ title: 'تم حفظ المسودة بنجاح ✓', description: `رقم المتابعة: ${data.trackingNumber}` })
        // Stay on same page for drafts - do NOT navigate away
      } else {
        toast({ title: 'تم إرسال طلبك بنجاح ✓', description: `رقم الطلب: ${data.trackingNumber}` })
        selectRequest(data.id)
      }
    } catch (e) {
      toast({ title: 'خطأ', description: (e as Error).message, variant: 'destructive' })
    } finally {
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

  if (!service) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 text-center space-y-3">
        <Button variant="ghost" onClick={() => setCitizenView('service-detail')} className="mb-2">
          <ArrowRight className="size-4" /> رجوع
        </Button>
        <p className="text-muted-foreground">الخدمة غير موجودة.</p>
      </div>
    )
  }

  const def = FORM_DEFS[service.code]

  if (!def) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 text-center space-y-3">
        <Button variant="ghost" onClick={() => setCitizenView('service-detail')} className="mb-2">
          <ArrowRight className="size-4" /> رجوع
        </Button>
        <p className="text-muted-foreground">لا توجد استمارة لهذه الخدمة.</p>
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
        <CardContent className="p-4 flex items-center gap-3">
          <span className="flex items-center justify-center size-12 rounded-xl bg-accent/20 border border-accent/40 shrink-0">
            <ServiceIcon name={service.iconName} className="size-6 text-accent" />
          </span>
          <div>
            <h1 className="text-base font-bold leading-tight">استمارة: {service.name}</h1>
            <p className="text-xs opacity-80 mt-0.5">كود الخدمة: {service.code} · {city}</p>
          </div>
        </CardContent>
      </Card>

      {/* Text fields */}
      <Card className="rounded-2xl border-border shadow-sm">
        <CardContent className="p-4 space-y-3">
          <h2 className="text-sm font-bold text-primary">البيانات الأساسية</h2>
          {def.textFields.map((tf) => (
            <div key={tf.key} className="space-y-1.5">
              <Label htmlFor={tf.key}>
                {tf.label}
                {tf.required && <span className="text-destructive">*</span>}
              </Label>
              <Input
                id={tf.key}
                value={textValues[tf.key] || ''}
                onChange={(e) => setTextValues((v) => ({ ...v, [tf.key]: e.target.value }))}
                placeholder={tf.placeholder}
                readOnly={tf.readonly}
                className={cn('h-12 text-base', tf.readonly && 'bg-secondary text-muted-foreground')}
              />
            </div>
          ))}

          {/* Request type */}
          <div className="space-y-1.5">
            <Label>نوع الطلب<span className="text-destructive">*</span></Label>
            <Select value={requestType} onValueChange={setRequestType}>
              <SelectTrigger className="h-12 text-base"><SelectValue /></SelectTrigger>
              <SelectContent>
                {def.requestTypes.map((t) => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* File uploads */}
      {def.fileFields.length > 0 && (
        <Card className="rounded-2xl border-border shadow-sm">
          <CardContent className="p-4 space-y-3">
            <h2 className="text-sm font-bold text-primary">المستندات المطلوبة</h2>
            <div className="space-y-3">
              {def.fileFields.map((ff) => (
                <FileUploadField
                  key={ff.key}
                  field={ff}
                  onChange={(f) => setFiles((prev) => ({ ...prev, [ff.key]: f }))}
                />
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Action buttons */}
      <div className="grid grid-cols-2 gap-2 sticky bottom-4 z-30 bg-secondary/80 backdrop-blur-sm rounded-xl p-3 border border-border shadow-lg">
        <Button
          type="button"
          size="lg"
          className="h-12 text-base"
          disabled={submitting}
          onClick={() => handleSubmit(false)}
        >
          {submitting ? <Loader2 className="size-5 animate-spin" /> : <Send className="size-4" />}
          إرسال الطلب
        </Button>
        <Button
          type="button"
          size="lg"
          variant="outline"
          className="h-12 text-base bg-white"
          disabled={submitting}
          onClick={() => handleSubmit(true)}
        >
          <Save className="size-4" /> احفظ كمسودة
        </Button>
      </div>
    </div>
  )
}
