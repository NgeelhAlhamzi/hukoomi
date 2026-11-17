'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/store/use-app-store'
import type { ServiceDTO, OfficeDTO } from '@/lib/types'
import { SERVICE_STEPS } from '@/lib/types'
import { ServiceIcon } from '@/components/shared/service-icon'
import { OfficeInfoBoxes } from '@/components/shared/office-info-boxes'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import {
  ArrowRight, Clock, BadgeCheck, CheckCircle2, Loader2, CircleDashed,
  MapPin, Phone, Copy, Map, FileText, Info, Save, Check, PhoneOff,
} from 'lucide-react'

function TypeTag({ type }: { type: ServiceDTO['type'] }) {
  if (type === 'online_full') {
    return <Badge className="bg-green-100 text-green-800 border-green-300 hover:bg-green-100">أونلاين بالكامل</Badge>
  }
  return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-300 hover:bg-yellow-100">حضور مرة واحدة</Badge>
}

function StepStatus({ status }: { status: 'done' | 'in_progress' | 'pending' }) {
  if (status === 'done') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 bg-green-100 border border-green-300 rounded-full px-2 py-0.5">
        <CheckCircle2 className="size-3.5" /> تم
      </span>
    )
  }
  if (status === 'in_progress') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-yellow-700 bg-yellow-100 border border-yellow-300 rounded-full px-2 py-0.5">
        <Loader2 className="size-3.5 animate-spin" /> جاري
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground bg-muted border border-border rounded-full px-2 py-0.5">
      <CircleDashed className="size-3.5" /> بانتظارك
    </span>
  )
}

export function ServiceDetail() {
  const city = useAppStore((s) => s.city)
  const selectedServiceCode = useAppStore((s) => s.selectedServiceCode)
  const setCitizenView = useAppStore((s) => s.setCitizenView)
  const selectRequest = useAppStore((s) => s.selectRequest)
  const { toast } = useToast()

  const [services, setServices] = useState<ServiceDTO[]>([])
  const [offices, setOffices] = useState<OfficeDTO[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [phoneDialog, setPhoneDialog] = useState(false)

  async function fetchData() {
    setLoading(true)
    try {
      const res = await fetch(`/api/services?city=${encodeURIComponent(city)}`)
      const data = await res.json()
      setServices(data.services || [])
      setOffices(data.offices || [])
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [city])

  const service = services.find((s) => s.code === selectedServiceCode) || null
  const office = offices.find((o) => o.city === city && o.serviceCode === selectedServiceCode) || null

  const onlineSteps = service ? SERVICE_STEPS[service.code]?.online || [] : []
  const inPersonSteps = service ? SERVICE_STEPS[service.code]?.inPerson || [] : []

  async function createRequest(draft: boolean) {
    if (!service) return
    setCreating(true)
    try {
      const res = await fetch('/api/citizen/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ serviceCode: service.code, city, draft }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل إنشاء الطلب')
      toast({
        title: draft ? 'تم حفظ المسودة' : 'تم إنشاء الطلب',
        description: `رقم التتبع: ${data.trackingNumber}`,
      })
      selectRequest(data.id)
    } catch (e) {
      toast({ title: 'خطأ', description: (e as Error).message, variant: 'destructive' })
    } finally {
      setCreating(false)
    }
  }

  function copyAddress() {
    if (!office || office.address === 'يتم التأكيد من المكتب') {
      toast({ title: 'لا يوجد عنوان متاح', variant: 'destructive' })
      return
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(office.address).then(() => {
        toast({ title: 'تم نسخ العنوان', description: office!.address })
      }).catch(() => {
        toast({ title: 'تعذر النسخ', variant: 'destructive' })
      })
    }
  }

  function openMaps() {
    if (!office || office.address === 'يتم التأكيد من المكتب') {
      toast({ title: 'لا يوجد عنوان متاح', variant: 'destructive' })
      return
    }
    window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(office.address)}`, '_blank')
  }

  function callOffice() {
    if (!office || office.phone === 'يتم التأكيد من المكتب') {
      setPhoneDialog(true)
      return
    }
    window.location.href = `tel:${office.phone}`
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-4 space-y-3">
        <Skeleton className="h-10 w-32" />
        <Skeleton className="h-48 rounded-xl" />
        <Skeleton className="h-40 rounded-xl" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
    )
  }

  if (!service) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 text-center space-y-3">
        <Button variant="ghost" onClick={() => setCitizenView('home')} className="mb-2">
          <ArrowRight className="size-4" /> رجوع
        </Button>
        <p className="text-muted-foreground">الخدمة غير موجودة.</p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-4 space-y-4">
      <Button variant="ghost" onClick={() => setCitizenView('home')} className="h-9 -mr-2">
        <ArrowRight className="size-4" /> رجوع
      </Button>

      {/* Header card */}
      <Card className="bg-primary text-primary-foreground border-accent/30 shadow-md">
        <CardContent className="p-5 space-y-3">
          <div className="flex items-start gap-3">
            <span className="flex items-center justify-center size-14 rounded-xl bg-accent/20 border border-accent/40 shrink-0">
              <ServiceIcon name={service.iconName} className="size-7 text-accent" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-bold leading-tight">{service.name}</h1>
                <TypeTag type={service.type} />
              </div>
              <p className="text-xs font-mono opacity-80 mt-1">{service.code}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="bg-primary-foreground/10 rounded-lg p-2.5">
              <p className="text-[11px] opacity-80">المدة المتوقعة</p>
              <p className="text-sm font-bold flex items-center gap-1">
                <Clock className="size-3.5 text-accent" /> {service.duration}
              </p>
            </div>
            <div className="bg-primary-foreground/10 rounded-lg p-2.5">
              <p className="text-[11px] opacity-80">الرسوم</p>
              <p className="text-sm font-bold">{service.price}</p>
            </div>
            {service.validity && (
              <div className="bg-primary-foreground/10 rounded-lg p-2.5 col-span-2">
                <p className="text-[11px] opacity-80">الصلاحية</p>
                <p className="text-sm font-bold flex items-center gap-1">
                  <BadgeCheck className="size-3.5 text-accent" /> {service.validity}
                </p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Documents */}
      <Card className="bg-white">
        <CardContent className="p-4 space-y-3">
          <h2 className="text-sm font-bold text-primary flex items-center gap-2">
            <FileText className="size-4 text-accent" /> المستندات المطلوبة
          </h2>
          <ul className="space-y-2">
            {service.documents.map((d, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <Check className="size-4 text-green-600 mt-0.5 shrink-0" />
                <span className="text-foreground">{d}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* Features */}
      <Card className="bg-white">
        <CardContent className="p-4 space-y-3">
          <h2 className="text-sm font-bold text-primary">الخدمات المتاحة</h2>
          <div className="flex flex-wrap gap-2">
            {service.features.map((f, i) => (
              <Badge key={i} variant="secondary" className="bg-primary/10 text-primary border-primary/20">
                {f}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Notes */}
      {service.notes && (
        <Alert className="bg-yellow-50 border-yellow-200 text-yellow-900">
          <Info className="size-4 text-yellow-600" />
          <AlertTitle className="text-yellow-900">ملاحظة هامة</AlertTitle>
          <AlertDescription className="text-yellow-800">{service.notes}</AlertDescription>
        </Alert>
      )}

      {/* Roadmap */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-primary">خارطة طريقك</h2>

        {/* Online steps */}
        <Card className="bg-white">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="flex items-center justify-center size-7 rounded-lg bg-green-100 text-green-700">
                <CheckCircle2 className="size-4" />
              </span>
              <h3 className="text-sm font-bold text-primary">من البيت (أونلاين)</h3>
            </div>
            <ol className="relative space-y-3 pr-2">
              {onlineSteps.map((step, i) => (
                <li key={i} className="relative pr-8">
                  {i < onlineSteps.length - 1 && (
                    <span className="absolute right-[14px] top-7 bottom-[-12px] w-px bg-border" aria-hidden />
                  )}
                  <span className="absolute right-0 top-0.5 flex items-center justify-center size-7 rounded-full bg-primary text-primary-foreground text-xs font-bold border-2 border-accent">
                    {i + 1}
                  </span>
                  <div className="bg-secondary rounded-lg p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-primary">{step}</p>
                      <StepStatus status="pending" />
                    </div>
                  </div>
                </li>
              ))}
              {onlineSteps.length === 0 && (
                <li className="text-sm text-muted-foreground">لا توجد خطوات أونلاين.</li>
              )}
            </ol>
          </CardContent>
        </Card>

        {/* In-person steps */}
        {inPersonSteps.length > 0 && (
          <Card className="bg-white">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center gap-2">
                <span className="flex items-center justify-center size-7 rounded-lg bg-yellow-100 text-yellow-700">
                  <MapPin className="size-4" />
                </span>
                <h3 className="text-sm font-bold text-primary">من المكتب (حضور)</h3>
              </div>

              {office && (
                <div className="bg-secondary rounded-lg p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-primary leading-snug">{office.name}</p>
                    {office.confirmed && (
                      <Badge className="bg-green-100 text-green-800 border-green-300 hover:bg-green-100 shrink-0">
                        <BadgeCheck className="size-3" /> مؤكد
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <MapPin className="size-3.5" /> {office.address}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button size="sm" variant="outline" onClick={openMaps} className="h-9">
                      <Map className="size-3.5" /> عرض على الخريطة
                    </Button>
                    <Button size="sm" variant="outline" onClick={callOffice} className="h-9">
                      <Phone className="size-3.5" /> اتصال بالمكتب
                    </Button>
                    <Button size="sm" variant="outline" onClick={copyAddress} className="h-9">
                      <Copy className="size-3.5" /> نسخ العنوان
                    </Button>
                  </div>
                </div>
              )}

              <ol className="relative space-y-3 pr-2">
                {inPersonSteps.map((step, i) => (
                  <li key={i} className="relative pr-8">
                    {i < inPersonSteps.length - 1 && (
                      <span className="absolute right-[14px] top-7 bottom-[-12px] w-px bg-border" aria-hidden />
                    )}
                    <span className="absolute right-0 top-0.5 flex items-center justify-center size-7 rounded-full bg-primary text-primary-foreground text-xs font-bold border-2 border-accent">
                      {onlineSteps.length + i + 1}
                    </span>
                    <div className="bg-secondary rounded-lg p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-primary">{step}</p>
                        <StepStatus status="pending" />
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        )}
      </section>

      {/* Office info boxes (Section 4 requirement) */}
      {inPersonSteps.length > 0 && office && (
        <OfficeInfoBoxes confirmed={office.confirmed} />
      )}

      {/* Action buttons */}
      <div className="sticky bottom-4 z-30 bg-secondary/80 backdrop-blur-sm rounded-xl p-3 border border-border shadow-lg">
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            size="lg"
            className="h-11"
            disabled={creating}
            onClick={() => createRequest(false)}
          >
            {creating ? <Loader2 className="size-4 animate-spin" /> : null}
            ابدأ الطلب الآن
          </Button>
          <Button
            type="button"
            size="lg"
            variant="outline"
            className="h-11 bg-white"
            disabled={creating}
            onClick={() => createRequest(true)}
          >
            <Save className="size-4" /> احفظ كمسودة
          </Button>
        </div>
      </div>

      {/* Phone dialog */}
      <Dialog open={phoneDialog} onOpenChange={setPhoneDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>طلب الرقم الصحيح من الأدمن</DialogTitle>
            <DialogDescription>
              رقم الهاتف لهذا المكتب لم يتم تأكيده بعد. تواصل مع الأدمن للحصول على الرقم الصحيح.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-3 bg-yellow-50 border border-yellow-200 rounded-lg p-3">
            <PhoneOff className="size-5 text-yellow-600" />
            <p className="text-sm text-yellow-900">الرقم الحالي: "يتم التأكيد من المكتب"</p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
