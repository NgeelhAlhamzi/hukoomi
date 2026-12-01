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
  CITIES, REQUEST_TYPES, STEP1_FIELDS, STEP2_WITNESS_FIELDS, getDocsForType,
  calculateAge, validateField, type FieldDef, type DocDef,
} from '@/lib/idcard-def'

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

async function uploadFile(blob: Blob, fieldKey: string, appId: string): Promise<string | null> {
  try {
    const fd = new FormData(); fd.append('file', blob, `${fieldKey}.jpg`); fd.append('fieldKey', fieldKey); fd.append('appId', appId)
    const res = await fetch('/api/upload', { method: 'POST', body: fd, credentials: 'same-origin' })
    const data = await res.json()
    return data.ok ? data.url : null
  } catch { return null }
}

// Fetch documents from application_documents for a given application
async function fetchDocuments(appId: string): Promise<Record<string, string | null>> {
  try {
    const res = await fetch(`/api/citizen/requests/${appId}/documents`, { credentials: 'same-origin' })
    if (!res.ok) return {}
    const data = await res.json()
    const docs: Record<string, string | null> = {}
    for (const doc of (data.documents || [])) {
      // file_name format: "fieldKey_originalName"
      const fileName = doc.fileName || ''
      const fieldKey = fileName.split('_')[0]
      if (fieldKey) docs[fieldKey] = doc.fileUrl
    }
    return docs
  } catch { return {} }
}

function DocUpload({ doc, onChange, initialUrl }: { doc: DocDef; onChange: (url: string | null, blob: Blob | null) => void; initialUrl?: string | null }) {
  const [fileName, setFileName] = useState<string | null>(null)
  const [preview, setPreview] = useState<string | null>(initialUrl || null)
  const [uploaded, setUploaded] = useState(!!initialUrl)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null); const file = e.target.files?.[0]; if (!file) return
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') { setError('نوع غير مدعوم'); return }
    if (file.size > 5 * 1024 * 1024) { setError('حجم كبير، حد أقصى 5 ميجا'); return }
    setBusy(true)
    try {
      let blob: Blob = file
      if (file.type.startsWith('image/')) blob = await resizeImage(file)
      const url = URL.createObjectURL(blob)
      setPreview(url); setFileName(file.name); setUploaded(true)
      // Pass BOTH the preview URL and the blob directly — no async refetch needed
      onChange(url, blob)
    } catch { setError('فشل معالجة الصورة') } finally { setBusy(false) }
  }
  function clear() { setFileName(null); setPreview(null); setError(null); setUploaded(false); onChange(null, null); if (inputRef.current) inputRef.current.value = '' }

  return (
    <div className="space-y-1.5">
      <Label className="flex items-center gap-1">{doc.label}{doc.required && <span className="text-destructive">*</span>}</Label>
      {doc.note && <p className="text-xs text-red-600 flex items-center gap-1"><AlertCircle className="size-3" />{doc.note}</p>}
      <input ref={inputRef} type="file" className="hidden" onChange={handleFile} accept="image/*,application/pdf" />
      <div onClick={() => !uploaded && !busy && inputRef.current?.click()} className={cn('flex items-center gap-2 p-3 rounded-xl border-2 transition bg-white', uploaded ? 'border-green-300 bg-green-50' : 'border-dashed border-border hover:border-accent cursor-pointer')}>
        <div className={cn('size-9 rounded-lg flex items-center justify-center shrink-0', uploaded ? 'bg-green-100' : 'bg-primary/10')}>
          {busy ? <Loader2 className="size-5 text-primary animate-spin" /> : uploaded ? <CheckCircle2 className="size-5 text-green-600" /> : <Upload className="size-5 text-primary" />}
        </div>
        <div className="flex-1 min-w-0">{uploaded ? <p className="text-sm font-medium text-green-800 truncate">{fileName || 'تم الرفع'}</p> : <p className="text-sm text-muted-foreground">اضغط لاختيار ملف</p>}</div>
        {preview && <img src={preview} alt="معاينة" className="size-10 rounded object-cover shrink-0 border border-border" />}
        {uploaded && !preview && <FileText className="size-5 text-muted-foreground shrink-0" />}
        {uploaded && !busy && <button type="button" onClick={(e) => { e.stopPropagation(); clear() }} className="size-7 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 flex items-center justify-center shrink-0"><X className="size-4" /></button>}
      </div>
      {error && <p className="text-xs text-destructive font-medium">{error}</p>}
    </div>
  )
}

export function IdCardForm() {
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
  const [docBlobs, setDocBlobs] = useState<Record<string, Blob | null>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [draftId, setDraftId] = useState<string | null>(null)
  const [showDraftPrompt, setShowDraftPrompt] = useState(false)
  const [success, setSuccess] = useState<{ trackingNumber: string; id: string } | null>(null)
  const [svcData, setSvcData] = useState<{ price: number | null; duration: number | null; title: string; description: string | null }>({ price: null, duration: null, title: '', description: null })

  const requestType = values['requestType'] || ''
  const dob = values['dob'] || ''
  const age = calculateAge(dob)

  // Steps: 0=type, 1=personal, 2=witnesses(conditional), 3=docs, 4=review
  const needsWitnesses = requestType === 'أول مرة'
  const stepList = needsWitnesses ? [0, 1, 2, 3, 4] : [0, 1, 3, 4]
  const stepIdx = stepList.indexOf(step)
  const totalSteps = stepList.length
  const stepTitles = needsWitnesses ? ['نوع الطلب', 'البيانات الشخصية', 'الشهود', 'المستندات', 'مراجعة'] : ['نوع الطلب', 'البيانات الشخصية', 'المستندات', 'مراجعة']

  useEffect(() => {
    let active = true
    async function init() {
      setLoading(true)
      try {
        const res = await fetch('/api/services', { credentials: 'same-origin' })
        const data = await res.json()
        if (!active) return
        const svc = (data.services || []).find((s: { code?: string; name?: string }) => s.code === 'ID-CARD' || (s.name || '').includes('بطاقة'))
        if (svc) setSvcData({ price: svc.priceNumber || svc.price, duration: svc.duration_days, title: svc.name || svc.title, description: svc.description })
        if (user) setValues(v => ({ ...v, fullNameAr: v.fullNameAr || user.name || '', phone: v.phone || user.phone || '', addressGov: v.addressGov || city || 'المكلا' }))
        if (user?.id) {
          try {
            const r = await fetch('/api/citizen/requests?status=drafts', { credentials: 'same-origin' })
            if (r.ok) {
              const d = await r.json()
              const draft = (d.requests || []).find((x: { status: string; serviceName: string; formData: Record<string, string> }) => x.status === 'draft' && (x.serviceName || '').includes('بطاقة'))
              if (draft) {
                setDraftId(draft.id); setValues(draft.formData || {})
                // Fetch saved documents from application_documents (not from form_data)
                const savedDocs = await fetchDocuments(draft.id)
                setDocUrls(savedDocs)
                setShowDraftPrompt(true)
              }
            }
          } catch {}
        }
      } catch {} finally { if (active) setLoading(false) }
    }
    init(); return () => { active = false }
  }, [user, city])

  const autoFill = useCallback(async () => {
    try {
      const r = await fetch('/api/citizen/profile', { credentials: 'same-origin' })
      if (r.ok) { const m = await r.json(); setValues(v => ({ ...v, fullNameAr: m.name || v.fullNameAr, phone: m.phone || v.phone, addressGov: m.city || v.addressGov })); toast({ title: 'تمت التعبئة التلقائية' }) }
    } catch {}
  }, [toast])

  function validateCurrentStep(): boolean {
    const errs: Record<string, string> = {}
    if (step === 0 && !requestType) errs.requestType = 'اختر نوع الطلب'
    if (step === 1) for (const f of STEP1_FIELDS) { const e = validateField(f.key, values[f.key] || '', f.required); if (e) errs[f.key] = e }
    if (step === 2 && needsWitnesses) for (const f of STEP2_WITNESS_FIELDS) { const e = validateField(f.key, values[f.key] || '', f.required); if (e) errs[f.key] = e }
    if (step === 3) for (const d of getDocsForType(requestType)) if (d.required && !docUrls[d.key]) errs[d.key] = 'هذا المستند مطلوب'
    setErrors(errs); return Object.keys(errs).length === 0
  }

  function next() { if (validateCurrentStep()) { const i = stepIdx + 1; if (i < totalSteps) setStep(stepList[i]) } }
  function prev() { const i = stepIdx - 1; if (i >= 0) setStep(stepList[i]) }

  async function handleSubmit(draft: boolean) {
    if (!user) return
    if (!draft) { for (const s of stepList.slice(0, -1)) { setStep(s); if (!validateCurrentStep()) { toast({ title: 'أكمل الحقول المطلوبة', variant: 'destructive' }); return } } setStep(stepList[stepList.length - 1]) }
    if (draft) setSavingDraft(true); else setSubmitting(true)
    try {
      const formData: Record<string, unknown> = { ...values, requestType }
      const body: Record<string, unknown> = { serviceCode: 'ID-CARD', city: values['addressGov'] || city, requestType, draft, formData }
      if (draftId) body.draftId = draftId

      // Step 1: Save/update the application record first
      const res = await fetch('/api/citizen/requests', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(body) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل')
      const appId = data.id || draftId
      if (!appId) throw new Error('لم يتم حفظ الطلب')

      // Step 2: Upload any pending blob files to /api/upload (saves to disk + inserts into application_documents)
      for (const d of getDocsForType(requestType)) {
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
        // If this was a draft (draftId existed or POST updated an existing draft),
        // submit it via PATCH to change status from 'draft' to 'pending_review'.
        // The PATCH response contains the tracking_number (auto-generated by DB trigger).
        let trackingNumber = data.trackingNumber || data.tracking_number || ''
        if (draftId) {
          try {
            const patchRes = await fetch('/api/citizen/requests', {
              method: 'PATCH', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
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
          // Fallback: fetch the tracking number directly from the requests list
          try {
            const r = await fetch(`/api/citizen/requests?status=all`, { credentials: 'same-origin' })
            const d = await r.json()
            const found = (d.requests || []).find((x: { id: string }) => x.id === appId)
            if (found?.trackingNumber) trackingNumber = found.trackingNumber
          } catch {}
        }
        setSuccess({ trackingNumber, id: appId })
      }
    } catch (e) { toast({ title: 'خطأ', description: (e as Error).message, variant: 'destructive' }) }
    finally { setSavingDraft(false); setSubmitting(false) }
  }

  if (loading) return <div className="mx-auto max-w-2xl px-4 py-4 space-y-3"><Skeleton className="h-10 w-32" /><Skeleton className="h-32 rounded-xl" /><Skeleton className="h-64 rounded-xl" /></div>

  if (showDraftPrompt && draftId) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8 text-center space-y-4">
        <div className="bg-yellow-50 border border-yellow-300 rounded-xl p-6 space-y-3">
          <p className="text-base font-bold text-yellow-900">عندك طلب غير مكتمل، تكمله؟</p>
          <div className="flex gap-2 justify-center">
            <Button onClick={() => setShowDraftPrompt(false)} className="bg-primary">أكمل</Button>
            <Button variant="outline" className="bg-white" onClick={() => { fetch('/api/citizen/requests', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ requestId: draftId, action: 'delete_draft' }) }).then(() => { setDraftId(null); setShowDraftPrompt(false); setValues({}); setDocUrls({}) }).catch(() => {}) }}>ابدأ من جديد</Button>
          </div>
        </div>
      </div>
    )
  }

  if (success) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-8 text-center space-y-4">
        <div className="flex items-center justify-center size-20 rounded-full bg-green-100 mx-auto"><Check className="size-10 text-green-600" /></div>
        <h1 className="text-xl font-bold text-primary">تم استلام طلبك</h1>
        <p className="text-lg font-mono font-bold text-accent">{success.trackingNumber}</p>
        <div className="bg-secondary rounded-xl p-4"><p className="text-sm text-foreground">حالتك: <span className="font-bold text-primary">بانتظار المراجعة</span></p><p className="text-sm text-muted-foreground mt-1">طلبك محفوظ، تقدر ترجع له أي وقت</p></div>
        <Button onClick={() => { selectRequest(success.id); setCitizenView('tracking') }} className="h-12">تتبع طلبي</Button>
      </div>
    )
  }

  function renderField(f: FieldDef) {
    const val = values[f.key] || ''; const err = errors[f.key]
    if (f.type === 'select') return (
      <div key={f.key} className="space-y-1.5">
        <Label htmlFor={f.key}>{f.label} {f.required && <span className="text-destructive">*</span>}</Label>
        <select id={f.key} value={val} onChange={(e) => setValues(v => ({ ...v, [f.key]: e.target.value }))} className="flex h-12 w-full rounded-md border border-input bg-white px-3 py-2 text-base focus-visible:ring-2 focus-visible:ring-ring">
          <option value="">اختر</option>{f.options?.map(o => <option key={o} value={o}>{o}</option>)}
        </select>
        {err && <p className="text-xs text-destructive">{err}</p>}
      </div>
    )
    if (f.type === 'date') return (
      <div key={f.key} className="space-y-1.5">
        <Label htmlFor={f.key}>{f.label} {f.required && <span className="text-destructive">*</span>}</Label>
        <Input id={f.key} type="date" value={val} onChange={(e) => setValues(v => ({ ...v, [f.key]: e.target.value }))} className={cn('h-12 text-base bg-white', err && 'border-destructive')} />
        {err && <p className="text-xs text-destructive">{err}</p>}
      </div>
    )
    return (
      <div key={f.key} className="space-y-1.5">
        <Label htmlFor={f.key}>{f.label} {f.required && <span className="text-destructive">*</span>}</Label>
        <Input id={f.key} value={val} onChange={(e) => setValues(v => ({ ...v, [f.key]: e.target.value }))} placeholder={f.placeholder} inputMode={f.inputMode} className={cn('h-12 text-base bg-white', err && 'border-destructive')} />
        {f.hint && <p className="text-xs text-muted-foreground">{f.hint}</p>}
        {err && <p className="text-xs text-destructive">{err}</p>}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-4 space-y-4">
      <Button variant="ghost" onClick={() => setCitizenView('service-detail')} className="h-9 -mr-2"><ArrowRight className="size-4" /> رجوع</Button>

      <Card className="bg-primary text-primary-foreground border-accent/30 rounded-2xl">
        <CardContent className="p-4 space-y-3">
          <h1 className="text-lg font-bold">{svcData.title || 'البطاقة الشخصية الذكية'}</h1>
          {svcData.description && <p className="text-xs opacity-80">{svcData.description}</p>}
          <p className="text-xs opacity-80">طلبك محفوظ، تقدر ترجع له أي وقت</p>
          <div className="flex gap-2 flex-wrap">
            <Badge className="bg-accent/20 text-accent border-accent/30"><Clock className="size-3" /> {svcData.duration || ''} أيام</Badge>
            <Badge className="bg-accent/20 text-accent border-accent/30"><User className="size-3" /> حضور مرة واحدة</Badge>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between bg-white rounded-xl p-3 border border-border">
        <span className="text-sm font-bold text-primary">{stepTitles[stepIdx]}</span>
        <div className="flex gap-1">{stepList.map((_, i) => <div key={i} className={cn('h-2 rounded-full transition-all', i === stepIdx ? 'w-8 bg-accent' : i < stepIdx ? 'w-2 bg-green-500' : 'w-2 bg-border')} />)}</div>
        <span className="text-xs text-muted-foreground">{stepIdx + 1} / {totalSteps}</span>
      </div>

      <div className="bg-green-50 border border-green-200 rounded-lg p-2 text-center"><p className="text-xs text-green-700">طلبك محفوظ، تقدر ترجع له أي وقت</p></div>

      {step === 1 && <Button variant="outline" size="sm" onClick={autoFill} className="w-full h-9 bg-white"><Sparkles className="size-4" /> التعبئة التلقائية</Button>}

      {step === 0 && (
        <Card className="rounded-2xl"><CardContent className="p-4 space-y-3">
          <h2 className="text-sm font-bold text-primary">نوع الطلب</h2>
          <div className="grid grid-cols-2 gap-2">
            {REQUEST_TYPES.map(t => <button key={t} type="button" onClick={() => setValues(v => ({ ...v, requestType: t }))} className={cn('p-3 rounded-xl border-2 text-sm font-bold transition', requestType === t ? 'border-accent bg-accent/10 text-primary' : 'border-border bg-white hover:border-accent/60')}>{t}</button>)}
          </div>
          {errors.requestType && <p className="text-xs text-destructive">{errors.requestType}</p>}
        </CardContent></Card>
      )}

      {step === 1 && <Card className="rounded-2xl"><CardContent className="p-4 space-y-3"><h2 className="text-sm font-bold text-primary">البيانات الشخصية</h2>{STEP1_FIELDS.map(renderField)}{age !== null && <p className="text-xs text-muted-foreground">العمر: {age} سنة</p>}</CardContent></Card>}

      {step === 2 && needsWitnesses && (
        <Card className="rounded-2xl"><CardContent className="p-4 space-y-3">
          <h2 className="text-sm font-bold text-primary">الشهود</h2>
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-2"><p className="text-xs text-blue-700">لازم حضور الشهود مع المواطن عند المراجعة</p></div>
          {STEP2_WITNESS_FIELDS.map(renderField)}
        </CardContent></Card>
      )}

      {step === 3 && (
        <Card className="rounded-2xl"><CardContent className="p-4 space-y-3">
          <h2 className="text-sm font-bold text-primary">المستندات</h2>
          <div className="space-y-3">
            {getDocsForType(requestType).map(d => (
              <DocUpload key={d.key} doc={d} initialUrl={docUrls[d.key]} onChange={(url, blob) => { setDocUrls(prev => ({ ...prev, [d.key]: url })); setDocBlobs(prev => ({ ...prev, [d.key]: blob })) }} />
            ))}
          </div>
        </CardContent></Card>
      )}

      {step === 4 && (
        <Card className="rounded-2xl"><CardContent className="p-4 space-y-3">
          <h2 className="text-sm font-bold text-primary">مراجعة</h2>
          <div className="bg-secondary rounded-xl p-3 space-y-1">
            <p className="text-sm font-bold text-primary">نوع الطلب: {requestType}</p>
            {STEP1_FIELDS.map(f => <p key={f.key} className="text-sm"><span className="font-bold">{f.label}:</span> {values[f.key] || '—'}</p>)}
            {needsWitnesses && STEP2_WITNESS_FIELDS.map(f => <p key={f.key} className="text-sm"><span className="font-bold">{f.label}:</span> {values[f.key] || '—'}</p>)}
            <div className="pt-2 border-t border-border"><p className="text-sm font-bold">المستندات:</p>{getDocsForType(requestType).map(d => <p key={d.key} className="text-sm flex items-center gap-1">{docUrls[d.key] ? <CheckCircle2 className="size-3.5 text-green-600" /> : <X className="size-3.5 text-muted-foreground" />}{d.label}</p>)}</div>
            <div className="pt-2 border-t border-border"><p className="text-sm"><span className="font-bold">الرسوم:</span> {svcData.price && svcData.price > 0 ? `${svcData.price} ريال` : 'يتم التأكيد من المكتب'}</p><p className="text-sm"><span className="font-bold">المدة:</span> {svcData.duration || ''} أيام</p></div>
          </div>
        </CardContent></Card>
      )}

      <div className="grid grid-cols-3 gap-2 sticky bottom-4 z-30 bg-secondary/80 backdrop-blur-sm rounded-xl p-3 border border-border shadow-lg">
        <Button type="button" variant="outline" className="h-12 bg-white" onClick={prev} disabled={stepIdx === 0 || submitting || savingDraft}><ArrowRight className="size-4" /> السابق</Button>
        <Button type="button" variant="outline" className="h-12 bg-white" onClick={() => handleSubmit(true)} disabled={submitting || savingDraft}>{savingDraft ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} مسودة</Button>
        {stepIdx < totalSteps - 1 ? <Button type="button" className="h-12" onClick={next} disabled={submitting || savingDraft}>التالي <ArrowLeft className="size-4" /></Button> : <Button type="button" className="h-12" onClick={() => handleSubmit(false)} disabled={submitting || savingDraft}>{submitting ? <Loader2 className="size-5 animate-spin" /> : 'إرسال الطلب'}</Button>}
      </div>
    </div>
  )
}
