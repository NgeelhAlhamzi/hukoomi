'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/store/use-app-store'
import type { OfficeDTO } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import {
  ArrowRight, MapPin, Phone, Copy, Map, Building2, Clock, PhoneOff,
} from 'lucide-react'

const CITIES = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين']

// Infer service type from office name
function inferServiceType(name: string): string {
  if (/جواز/.test(name)) return 'جوازات'
  if (/أحوال|بطاقة/.test(name)) return 'أحوال'
  if (/مرور|سير/.test(name)) return 'مرور'
  if (/ضرائب|ضريبة/.test(name)) return 'ضرائب'
  if (/سجل\s*تجاري|تجاري/.test(name)) return 'سجل تجاري'
  return 'عام'
}

export function OfficesPage() {
  const city = useAppStore((s) => s.city)
  const setCity = useAppStore((s) => s.setCity)
  const setCitizenView = useAppStore((s) => s.setCitizenView)
  const { toast } = useToast()

  const [offices, setOffices] = useState<OfficeDTO[]>([])
  const [loading, setLoading] = useState(true)

  async function fetchOffices(selectedCity: string) {
    setLoading(true)
    try {
      const res = await fetch(`/api/offices?city=${encodeURIComponent(selectedCity)}`, { credentials: 'same-origin' })
      const data = await res.json()
      setOffices(data.offices || [])
    } catch {
      setOffices([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchOffices(city)
  }, [city])

  function copyAddress(addr: string) {
    if (!addr || addr === 'يتم التأكيد من المكتب') {
      toast({ title: 'لا يوجد عنوان متاح', variant: 'destructive' })
      return
    }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(addr).then(() => {
        toast({ title: 'تم نسخ العنوان', description: addr })
      }).catch(() => {
        toast({ title: 'تعذر النسخ', variant: 'destructive' })
      })
    }
  }

  function openMaps(addr: string) {
    if (!addr || addr === 'يتم التأكيد من المكتب') {
      toast({ title: 'لا يوجد عنوان متاح', variant: 'destructive' })
      return
    }
    window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`, '_blank')
  }

  function callOffice(phone: string) {
    if (!phone || phone.startsWith('يتم التأكيد')) {
      toast({ title: 'رقم المكتب غير متاح', description: 'يتم التأكيد من المكتب', variant: 'destructive' })
      return
    }
    window.location.href = `tel:${phone}`
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-4 space-y-4">
      <Button variant="ghost" onClick={() => setCitizenView('home')} className="h-9 -mr-2">
        <ArrowRight className="size-4" /> رجوع للرئيسية
      </Button>

      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-primary">أقرب مكتب لي</h1>
      </div>

      {/* City selector */}
      <div className="flex items-center gap-2 bg-white rounded-xl p-3 border border-border">
        <MapPin className="size-4 text-accent shrink-0" />
        <span className="text-sm font-bold text-primary shrink-0">مدينتك:</span>
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="flex-1 h-9 rounded-md border border-input bg-background px-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      ) : offices.length === 0 ? (
        <Card className="bg-white">
          <CardContent className="p-8 flex flex-col items-center text-center gap-3">
            <span className="flex items-center justify-center size-14 rounded-full bg-secondary">
              <Building2 className="size-7 text-muted-foreground" />
            </span>
            <p className="font-bold text-primary">لا توجد مكاتب في {city}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {offices.map((o) => {
            const serviceType = inferServiceType(o.name)
            const hasRealPhone = o.phone && !o.phone.startsWith('يتم التأكيد')
            return (
              <Card key={o.id} className="bg-white">
                <CardContent className="p-4 space-y-3">
                  {/* Office name + service type badge */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <span className="flex items-center justify-center size-10 rounded-lg bg-primary/10 shrink-0">
                        <Building2 className="size-5 text-primary" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-primary leading-snug">{o.name}</p>
                        <Badge variant="secondary" className="mt-1 bg-accent/10 text-accent border-accent/20">
                          {serviceType}
                        </Badge>
                      </div>
                    </div>
                  </div>

                  {/* Address */}
                  <div className="flex items-start gap-2 text-sm">
                    <MapPin className="size-4 text-muted-foreground shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs text-muted-foreground">العنوان</p>
                      <p className="text-foreground">{o.address || 'يتم التأكيد من المكتب'}</p>
                    </div>
                  </div>

                  {/* City */}
                  <div className="flex items-start gap-2 text-sm">
                    <Building2 className="size-4 text-muted-foreground shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs text-muted-foreground">المحافظة</p>
                      <p className="text-foreground">{o.city}</p>
                    </div>
                  </div>

                  {/* Working hours */}
                  <div className="flex items-start gap-2 text-sm">
                    <Clock className="size-4 text-muted-foreground shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs text-muted-foreground">الدوام</p>
                      <p className="text-foreground">الأحد - الخميس 8 صباحاً - 2 ظهراً</p>
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex gap-2 pt-1">
                    {hasRealPhone && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-9 bg-white"
                        onClick={() => callOffice(o.phone)}
                      >
                        <Phone className="size-3.5" /> اتصال
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-9 bg-white"
                      onClick={() => openMaps(o.address)}
                      disabled={!o.address || o.address === 'يتم التأكيد من المكتب'}
                    >
                      <Map className="size-3.5" /> الخريطة
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-9 bg-white"
                      onClick={() => copyAddress(o.address)}
                      disabled={!o.address || o.address === 'يتم التأكيد من المكتب'}
                    >
                      <Copy className="size-3.5" /> نسخ
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
