'use client'

import { useEffect, useState, useCallback } from 'react'
import { useAppStore } from '@/store/use-app-store'
import { CITIES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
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
  ArrowRight,
  Loader2,
  Send,
  Upload,
  FileText,
  ImageIcon,
  ShieldAlert,
  Lightbulb,
  MessageSquareWarning,
  CheckCircle2,
  Inbox,
  Lock,
  MapPin,
} from 'lucide-react'

type ComplaintType = 'complaint' | 'suggestion' | 'extortion'

const TYPE_LABELS: Record<ComplaintType, string> = {
  complaint: 'شكوى',
  suggestion: 'اقتراح',
  extortion: 'تبليغ عن ابتزاز',
}

const STATUS_LABELS: Record<string, string> = {
  pending: 'قيد المعالجة',
  in_progress: 'قيد المعالجة',
  resolved: 'تم الحل',
}

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  in_progress: 'bg-blue-100 text-blue-800 border-blue-300',
  resolved: 'bg-green-100 text-green-800 border-green-300',
}

type ComplaintDTO = {
  id: string
  trackingNumber: string
  type: ComplaintType
  officeName: string | null
  city: string | null
  description: string
  isSecret: boolean
  status: string
  adminResponse: string | null
  createdAt: string
}

const TYPE_BUTTONS: {
  value: ComplaintType
  label: string
  icon: typeof MessageSquareWarning
}[] = [
  { value: 'complaint', label: 'شكوى', icon: MessageSquareWarning },
  { value: 'suggestion', label: 'اقتراح', icon: Lightbulb },
  { value: 'extortion', label: 'تبليغ عن ابتزاز', icon: ShieldAlert },
]

export function ComplaintsPage() {
  const setCitizenView = useAppStore((s) => s.setCitizenView)
  const { toast } = useToast()

  const [type, setType] = useState<ComplaintType>('complaint')
  const [officeName, setOfficeName] = useState('')
  const [city, setCity] = useState<string>('')
  const [description, setDescription] = useState('')
  const [isSecret, setIsSecret] = useState(false)
  const [attachment, setAttachment] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const [complaints, setComplaints] = useState<ComplaintDTO[]>([])
  const [loadingList, setLoadingList] = useState(true)

  const fetchComplaints = useCallback(async () => {
    setLoadingList(true)
    try {
      const res = await fetch('/api/citizen/complaints')
      const data = await res.json()
      setComplaints(data.complaints || [])
    } catch {
      // silent
    } finally {
      setLoadingList(false)
    }
  }, [])

  useEffect(() => {
    fetchComplaints()
  }, [fetchComplaints])

  // When extortion is selected, force secret on and lock the switch
  useEffect(() => {
    if (type === 'extortion') setIsSecret(true)
  }, [type])

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    const okType = f.type.startsWith('image/') || f.type === 'application/pdf'
    if (!okType) {
      toast({
        title: 'نوع ملف غير مدعوم',
        description: 'يمكنك رفع صورة أو ملف PDF فقط.',
        variant: 'destructive',
      })
      return
    }
    if (f.size > 5 * 1024 * 1024) {
      toast({
        title: 'حجم الملف كبير',
        description: 'الحد الأقصى 5 ميجا.',
        variant: 'destructive',
      })
      return
    }
    setAttachment(f)
  }

  function pickType(t: ComplaintType) {
    setType(t)
    if (t === 'extortion') setIsSecret(true)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!description.trim()) {
      toast({ title: 'اكتب الوصف', variant: 'destructive' })
      return
    }
    setSubmitting(true)
    try {
      const form = new FormData()
      form.append('type', type)
      form.append('officeName', officeName.trim())
      form.append('city', city)
      form.append('description', description.trim())
      form.append('isSecret', String(type === 'extortion' ? true : isSecret))
      if (attachment) form.append('attachment', attachment)

      const res = await fetch('/api/citizen/complaints', {
        method: 'POST',
        body: form,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل إرسال الشكوى')

      toast({
        title: 'تم استلام شكواك بنجاح',
        description: `سيتم التواصل معك قريباً. شكراً لثقتك، صوتك مهم. رقم التتبع: ${data.trackingNumber}`,
      })

      // reset
      setDescription('')
      setOfficeName('')
      setAttachment(null)
      setIsSecret(false)
      setType('complaint')
      const fileInput = document.getElementById('complaint-attachment') as HTMLInputElement | null
      if (fileInput) fileInput.value = ''

      fetchComplaints()
    } catch (err) {
      toast({
        title: 'خطأ',
        description: (err as Error).message,
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-4 space-y-5">
      <Button variant="ghost" onClick={() => setCitizenView('home')} className="h-9 -mr-2">
        <ArrowRight className="size-4" /> رجوع للرئيسية
      </Button>

      <div className="space-y-1">
        <h1 className="text-xl font-bold text-primary">الشكاوى والاقتراحات</h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          صوتك يوصلنا. ابعث لنا شكواك أو اقتراحك أو بلاغك عن ابتزاز بكل سرية وأمان.
        </p>
      </div>

      {/* Type selector - 3 big buttons */}
      <div className="grid grid-cols-3 gap-2">
        {TYPE_BUTTONS.map((t) => {
          const Icon = t.icon
          const active = type === t.value
          return (
            <button
              key={t.value}
              type="button"
              onClick={() => pickType(t.value)}
              className={cn(
                'flex flex-col items-center justify-center gap-1.5 rounded-2xl border-2 p-3 transition-all min-h-[88px] text-center',
                active
                  ? 'border-accent bg-accent/10 text-primary shadow-sm'
                  : 'border-border bg-white text-primary hover:border-accent/60',
              )}
            >
              <span
                className={cn(
                  'flex items-center justify-center size-9 rounded-xl',
                  active ? 'bg-accent/20' : 'bg-primary/10',
                )}
              >
                <Icon className={cn('size-5', active ? 'text-accent' : 'text-primary')} />
              </span>
              <span className="text-xs font-bold leading-tight">{t.label}</span>
            </button>
          )
        })}
      </div>

      {/* Secret extortion alert */}
      <Alert className="bg-green-50 border-green-300 text-green-900">
        <Lock className="size-4 text-green-700" />
        <AlertDescription className="text-green-800 font-medium">
          كل بلاغات الابتزاز سرية تماماً، ولا يظهر اسمك لأي شخص.
        </AlertDescription>
      </Alert>

      {/* Form */}
      <Card className="bg-white rounded-2xl">
        <CardContent className="p-4 sm:p-5">
          <form onSubmit={submit} className="space-y-4">
            {/* Type select */}
            <div className="space-y-1.5">
              <Label htmlFor="complaint-type" className="text-sm font-bold text-primary">
                نوع البلاغ
              </Label>
              <Select value={type} onValueChange={(v) => pickType(v as ComplaintType)}>
                <SelectTrigger id="complaint-type" className="w-full h-11 bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TYPE_BUTTONS.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Office name (optional) */}
            <div className="space-y-1.5">
              <Label htmlFor="office-name" className="text-sm font-bold text-primary">
                اسم المكتب <span className="text-muted-foreground font-normal">(اختياري)</span>
              </Label>
              <Input
                id="office-name"
                value={officeName}
                onChange={(e) => setOfficeName(e.target.value)}
                placeholder="مثال: مصلحة الأحوال المدنية - المكلا"
                className="h-11 bg-white"
              />
            </div>

            {/* City select */}
            <div className="space-y-1.5">
              <Label htmlFor="complaint-city" className="text-sm font-bold text-primary">
                المدينة
              </Label>
              <Select value={city} onValueChange={setCity}>
                <SelectTrigger id="complaint-city" className="w-full h-11 bg-white">
                  <SelectValue placeholder="اختر المدينة" />
                </SelectTrigger>
                <SelectContent>
                  {CITIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Description (required) */}
            <div className="space-y-1.5">
              <Label htmlFor="description" className="text-sm font-bold text-primary">
                التفاصيل <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="اكتب تفاصيل شكواك أو اقتراحك هنا..."
                className="min-h-32 bg-white resize-y"
                required
              />
            </div>

            {/* File upload */}
            <div className="space-y-1.5">
              <Label className="text-sm font-bold text-primary">
                مرفق <span className="text-muted-foreground font-normal">(اختياري)</span>
              </Label>
              <label
                htmlFor="complaint-attachment"
                className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-border rounded-xl p-6 cursor-pointer hover:border-accent hover:bg-accent/5 transition-colors bg-white"
              >
                {attachment ? (
                  <div className="flex items-center gap-2 text-sm text-green-700">
                    <CheckCircle2 className="size-5" />
                    <span className="truncate max-w-[200px]">{attachment.name}</span>
                  </div>
                ) : (
                  <>
                    <span className="flex items-center justify-center size-12 rounded-full bg-secondary">
                      <Upload className="size-6 text-muted-foreground" />
                    </span>
                    <p className="text-sm font-semibold text-primary">ارفع صورة أو ملف PDF</p>
                    <p className="text-xs text-muted-foreground">حتى 5 ميجا</p>
                  </>
                )}
                <input
                  id="complaint-attachment"
                  type="file"
                  accept="image/*,application/pdf"
                  className="sr-only"
                  onChange={handleFile}
                />
              </label>
            </div>

            {/* Secret switch */}
            <div
              className={cn(
                'flex items-center justify-between gap-3 rounded-xl border p-3',
                type === 'extortion'
                  ? 'border-green-300 bg-green-50'
                  : 'border-border bg-secondary/50',
              )}
            >
              <div className="flex items-start gap-2 min-w-0">
                <Lock className="size-4 text-primary shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-primary">إرسال بشكل سري</p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {type === 'extortion'
                      ? 'مفعّل تلقائياً لبلاغات الابتزاز'
                      : 'لن يظهر اسمك للمسؤول'}
                  </p>
                </div>
              </div>
              <Switch
                checked={type === 'extortion' ? true : isSecret}
                disabled={type === 'extortion'}
                onCheckedChange={setIsSecret}
              />
            </div>

            {/* Submit */}
            <Button
              type="submit"
              disabled={submitting}
              className="w-full h-12 text-base"
            >
              {submitting ? (
                <Loader2 className="size-5 animate-spin" />
              ) : (
                <Send className="size-5" />
              )}
              إرسال
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* List of citizen's own complaints */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-primary">شكاواي السابقة</h2>
          <span className="text-xs text-muted-foreground">
            {complaints.length} بلاغ
          </span>
        </div>

        {loadingList ? (
          <div className="space-y-2">
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
        ) : complaints.length === 0 ? (
          <Card className="bg-white rounded-2xl">
            <CardContent className="p-8 flex flex-col items-center text-center gap-3">
              <span className="flex items-center justify-center size-14 rounded-full bg-secondary">
                <Inbox className="size-7 text-muted-foreground" />
              </span>
              <p className="font-bold text-primary">لا توجد شكاوى بعد</p>
              <p className="text-sm text-muted-foreground">
                ابدأ بإرسال أول شكوى أو اقتراح، صوتك يوصلنا.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {complaints.map((c) => {
              const typeLabel = TYPE_LABELS[c.type] || c.type
              const statusLabel = STATUS_LABELS[c.status] || c.status
              const statusColor = STATUS_COLORS[c.status] || 'bg-gray-100 text-gray-800 border-gray-300'
              const shortDesc = c.description.length > 120
                ? c.description.slice(0, 120) + '...'
                : c.description
              return (
                <Card key={c.id} className="bg-white rounded-2xl">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge
                            variant="secondary"
                            className="bg-primary/10 text-primary border-primary/20"
                          >
                            {typeLabel}
                          </Badge>
                          {c.isSecret && (
                            <Badge className="bg-green-100 text-green-800 border-green-300">
                              <Lock className="size-3" /> سري
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs font-mono font-bold text-accent mt-2">
                          {c.trackingNumber}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border shrink-0',
                          statusColor,
                        )}
                      >
                        {statusLabel}
                      </span>
                    </div>

                    <p className="text-sm text-foreground leading-relaxed">{shortDesc}</p>

                    <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                      {c.city && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3.5" /> {c.city}
                        </span>
                      )}
                      {c.officeName && (
                        <span className="inline-flex items-center gap-1">
                          <FileText className="size-3.5" /> {c.officeName}
                        </span>
                      )}
                      <span>
                        {new Date(c.createdAt).toLocaleDateString('ar')}
                      </span>
                    </div>

                    {c.adminResponse && (
                      <div className="rounded-lg border border-accent/30 bg-accent/5 p-3 space-y-1">
                        <p className="text-xs font-bold text-primary flex items-center gap-1">
                          <MessageSquareWarning className="size-3.5 text-accent" />
                          رد المسؤول
                        </p>
                        <p className="text-xs text-foreground leading-relaxed">{c.adminResponse}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
