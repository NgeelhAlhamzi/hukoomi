'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/store/use-app-store'
import type { ServiceDTO, OfficeDTO } from '@/lib/types'
import { SERVICE_STEPS } from '@/lib/types'
import { ServiceIcon } from '@/components/shared/service-icon'
import { OfficeInfoBoxes } from '@/components/shared/office-info-boxes'
import { Footer } from '@/components/layout/footer'
import { VotingSection } from '@/components/citizen/voting-section'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, SheetDescription } from '@/components/ui/sheet'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import { normalizeArabic } from '@/lib/normalize'
import { Search, ChevronLeft, MapPin, BadgeCheck, Clock, FileSearch, ShieldAlert, Building2, ArrowLeft, Heart, MessageSquareWarning, X, Store, Receipt } from 'lucide-react'

function TypeTag({ submissionMethod }: { submissionMethod?: string }) {
  // Show the submission method from DB: "الحضور مرة واحدة" or "أونلاين فقط"
  const label = submissionMethod === 'online_only' ? 'أونلاين فقط' : 'الحضور مرة واحدة'
  const cls = submissionMethod === 'online_only'
    ? 'bg-green-100 text-green-800 border-green-300 hover:bg-green-100'
    : 'bg-yellow-100 text-yellow-800 border-yellow-300 hover:bg-yellow-100'
  return <Badge className={cls}>{label}</Badge>
}

export function CitizenHome() {
  const city = useAppStore((s) => s.city)
  const selectService = useAppStore((s) => s.selectService)
  const selectRequest = useAppStore((s) => s.selectRequest)
  const setCitizenView = useAppStore((s) => s.setCitizenView)
  const { toast } = useToast()

  const [services, setServices] = useState<ServiceDTO[]>([])
  const [offices, setOffices] = useState<OfficeDTO[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [trackingInput, setTrackingInput] = useState('')
  const [trackOpen, setTrackOpen] = useState(false)

  // Fetch all services + offices for the city
  async function fetchData() {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/services?city=${encodeURIComponent(city)}`, { credentials: 'same-origin' })
      const data = await res.json()
      setServices(data.services || [])
      setOffices(data.offices || [])
    } catch {
      setError('تعذر تحميل الخدمات. تأكد من اتصالك بالإنترنت.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [city])

  // Instant local search — filter on already-loaded services, no debounce, no loading state.
  // Normalizes both the query and the service title+description so that
  // "بطاقه" matches "بطاقة" (ة→ه), "رخصه" matches "رخصة", etc.
  const normalizedQuery = normalizeArabic(search)
  const filtered = normalizedQuery
    ? services.filter((s) => {
        const title = normalizeArabic(s.name || '')
        const desc = normalizeArabic(s.description || '')
        return title.includes(normalizedQuery) || desc.includes(normalizedQuery)
      })
    : services

  // Services from DB that have dedicated custom forms (بطاقة، جواز، قيادة).
  // The other DB services (مخالفات مرور، سجل تجاري، ضرائب) are replaced by
  // custom pages below, so we exclude them from the DB list to avoid duplication.
  const CUSTOM_CODES = ['ID-CARD', 'PASSPORT', 'LICENSE']
  const dbServicesForList = filtered.filter(s => CUSTOM_CODES.includes(s.code))

  // Section 1 "اش تبي تنجز اليوم؟" — always show the 3 core services (بطاقة، جواز، قيادة)
  const featured = services.filter(s => ['ID-CARD', 'PASSPORT', 'LICENSE'].includes(s.code)).slice(0, 3)

  const cityOffices = offices.filter((o) => o.city === city)

  function submitTracking() {
    const t = trackingInput.trim()
    if (!t) {
      toast({ title: 'أدخل رقم التتبع', variant: 'destructive' })
      return
    }
    setTrackOpen(false)
    setTrackingInput('')
    toast({ title: 'تم البحث', description: `رقم التتبع: ${t}` })
    // In a real app we would navigate to the tracking view with the entered number.
    // Here we just notify the user; full lookup requires admin verification.
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-4 space-y-6">
      {/* Search */}
      <div className="relative">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث عن خدمة... جواز، بطاقة، محل..."
          className="pr-9 pl-9 h-11 bg-white"
        />
        {search.trim() && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-primary"
            aria-label="مسح"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Search results — show when user types */}
      {normalizedQuery && !loading && (
        <Card className="bg-white">
          <CardContent className="p-4 space-y-2">
            <h2 className="text-sm font-bold text-primary">نتائج البحث</h2>
            {(() => {
              // Build unified search list: 6 services (3 DB + 3 custom)
              const dbMatches = services.filter(s => ['ID-CARD', 'PASSPORT', 'LICENSE'].includes(s.code))
                .filter(s => normalizeArabic(s.name || '').includes(normalizedQuery) || normalizeArabic(s.description || '').includes(normalizedQuery))
                .map(s => ({
                  key: s.code,
                  name: s.name,
                  duration: s.duration,
                  method: s.submissionMethod,
                  icon: null as React.ReactNode,
                  onClick: () => selectService(s.code),
                  iconName: s.iconName,
                }))

              const customServices = [
                { key: 'traffic-fines', name: 'مخالفات مرور', duration: 'فوري', method: 'online_only', icon: ShieldAlert, view: 'traffic-fines' as const },
                { key: 'business-form', name: 'سجل تجاري', duration: '10 أيام', method: 'in_person_once', icon: Store, view: 'business-form' as const },
                { key: 'tax-form', name: 'سداد الضرائب', duration: 'فوري', method: 'online_only', icon: Receipt, view: 'tax-form' as const },
              ]
              const customMatches = customServices
                .filter(s => normalizeArabic(s.name).includes(normalizedQuery))
                .map(s => ({
                  key: s.key,
                  name: s.name,
                  duration: s.duration,
                  method: s.method,
                  icon: <s.icon className="size-5 text-accent" /> as React.ReactNode,
                  onClick: () => setCitizenView(s.view),
                  iconName: null as string | null,
                }))

              const allMatches = [...dbMatches, ...customMatches]

              if (allMatches.length === 0) {
                return (
                  <div className="text-center py-6">
                    <FileSearch className="size-8 mx-auto text-muted-foreground opacity-40 mb-2" />
                    <p className="font-bold text-primary">ما لقينا خدمة بهذا الاسم</p>
                    <Button variant="outline" size="sm" className="mt-2" onClick={() => setSearch('')}>عرض كل الخدمات</Button>
                  </div>
                )
              }

              return allMatches.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={m.onClick}
                  className="w-full flex items-center gap-3 bg-primary/5 hover:bg-primary/10 rounded-xl p-3 transition-colors text-right"
                >
                  <span className="flex items-center justify-center size-10 rounded-lg bg-primary shrink-0">
                    {m.icon || <ServiceIcon name={m.iconName!} className="size-5 text-accent" />}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm text-primary leading-tight">{m.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                      <Clock className="size-3" /> {m.duration}
                    </p>
                  </div>
                  <TypeTag submissionMethod={m.method} />
                </button>
              ))
            })()}
          </CardContent>
        </Card>
      )}

      {/* What to do today */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-primary">اش تبي تنجز اليوم؟</h2>
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-32 rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {featured.map((s, i) => (
              <button
                key={s.code + '-' + i}
                type="button"
                onClick={() => selectService(s.code)}
                className="text-right"
              >
                <Card className="h-full bg-primary text-primary-foreground border-accent/40 hover:border-accent transition-colors shadow-md">
                  <CardContent className="p-4 flex flex-col gap-3">
                    <div className="flex items-start justify-between">
                      <span className="flex items-center justify-center size-12 rounded-xl bg-accent/20 border border-accent/40">
                        <ServiceIcon name={s.iconName} className="size-6 text-accent" />
                      </span>
                      <TypeTag submissionMethod={s.submissionMethod} />
                    </div>
                    <div>
                      <p className="font-bold text-base leading-tight">{s.name}</p>
                      <p className="text-xs opacity-80 mt-0.5">{s.duration}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-accent text-xs font-semibold mt-1">
                      ابدأ الآن
                      <ChevronLeft className="size-3.5" />
                    </span>
                  </CardContent>
                </Card>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Quick services — 4 only: استعلام عن طلب، مخالفات، أقرب مكتب لي، شكوى أو اقتراح */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-primary">خدمات سريعة</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Button
            type="button"
            variant="outline"
            className="h-auto py-4 justify-start bg-white border-primary/20 hover:border-accent hover:bg-accent/5"
            onClick={() => setCitizenView('inquiry')}
          >
            <span className="flex items-center gap-3">
              <span className="flex items-center justify-center size-10 rounded-lg bg-primary/10">
                <FileSearch className="size-5 text-primary" />
              </span>
              <span className="text-right">
                <span className="block text-sm font-bold text-primary">استعلام عن طلب</span>
                <span className="block text-xs text-muted-foreground">أدخل رقم التتبع</span>
              </span>
            </span>
          </Button>

          <Button
            type="button"
            variant="outline"
            className="h-auto py-4 justify-start bg-white border-primary/20 hover:border-accent hover:bg-accent/5"
            onClick={() => setCitizenView('traffic-fines')}
          >
            <span className="flex items-center gap-3">
              <span className="flex items-center justify-center size-10 rounded-lg bg-primary/10">
                <ShieldAlert className="size-5 text-primary" />
              </span>
              <span className="text-right">
                <span className="block text-sm font-bold text-primary">مخالفات</span>
                <span className="block text-xs text-muted-foreground">استعلام عن المخالفات</span>
              </span>
            </span>
          </Button>

          <Button
            type="button"
            variant="outline"
            className="h-auto py-4 justify-start bg-white border-primary/20 hover:border-accent hover:bg-accent/5"
            onClick={() => setCitizenView('offices')}
          >
            <span className="flex items-center gap-3">
              <span className="flex items-center justify-center size-10 rounded-lg bg-primary/10">
                <Building2 className="size-5 text-primary" />
              </span>
              <span className="text-right">
                <span className="block text-sm font-bold text-primary">أقرب مكتب لي</span>
                <span className="block text-xs text-muted-foreground">مكاتب {city}</span>
              </span>
            </span>
          </Button>

          <Button
            type="button"
            variant="outline"
            className="h-auto py-4 justify-start bg-white border-primary/20 hover:border-accent hover:bg-accent/5"
            onClick={() => setCitizenView('complaint-form')}
          >
            <span className="flex items-center gap-3">
              <span className="flex items-center justify-center size-10 rounded-lg bg-primary/10">
                <MessageSquareWarning className="size-5 text-primary" />
              </span>
              <span className="text-right">
                <span className="block text-sm font-bold text-primary">قدم شكوى أو اقتراح</span>
                <span className="block text-xs text-muted-foreground">صوتك يوصلنا بكل سرية</span>
              </span>
            </span>
          </Button>
        </div>
      </section>

      {/* Services directory — compact row list */}
      <section className="space-y-3">
        <Card className="bg-white">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-primary">الخدمات</h2>
              <Button variant="ghost" size="sm" className="text-accent hover:text-accent hover:bg-accent/10 h-8 text-xs" onClick={() => setSearch('')}>
                كل الخدمات
              </Button>
            </div>
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            {loading ? (
              <div className="space-y-2">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-16 rounded-xl" />
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                {/* 3 DB services: بطاقة شخصية، جواز سفر، رخصة قيادة */}
                {services.filter(s => ['ID-CARD', 'PASSPORT', 'LICENSE'].includes(s.code)).map((s, i) => (
                  <button
                    key={s.code + '-' + i}
                    type="button"
                    onClick={() => selectService(s.code)}
                    className="w-full flex items-center gap-3 bg-primary/5 hover:bg-primary/10 rounded-xl p-3 transition-colors text-right"
                  >
                    <span className="flex items-center justify-center size-10 rounded-lg bg-primary shrink-0">
                      <ServiceIcon name={s.iconName} className="size-5 text-accent" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm text-primary leading-tight">{s.name}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                        <Clock className="size-3" /> {s.duration}
                      </p>
                    </div>
                    <TypeTag submissionMethod={s.submissionMethod} />
                  </button>
                ))}
                {/* 3 custom services: مخالفات مرور، سجل تجاري، سداد الضرائب */}
                {[
                  { view: 'traffic-fines' as const, icon: ShieldAlert, name: 'مخالفات مرور', duration: 'فوري', method: 'online_only' },
                  { view: 'business-form' as const, icon: Store, name: 'سجل تجاري', duration: '10 أيام', method: 'in_person_once' },
                  { view: 'tax-form' as const, icon: Receipt, name: 'سداد الضرائب', duration: 'فوري', method: 'online_only' },
                ].map((svc) => (
                  <button
                    key={svc.view}
                    type="button"
                    onClick={() => setCitizenView(svc.view)}
                    className="w-full flex items-center gap-3 bg-primary/5 hover:bg-primary/10 rounded-xl p-3 transition-colors text-right"
                  >
                    <span className="flex items-center justify-center size-10 rounded-lg bg-primary shrink-0">
                      <svc.icon className="size-5 text-accent" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-sm text-primary leading-tight">{svc.name}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                        <Clock className="size-3" /> {svc.duration}
                      </p>
                    </div>
                    <TypeTag submissionMethod={svc.method} />
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Office info section — removed. Only "أقرب مكتب لي" button in quick services. */}

      {/* Voting section (Section 13) */}
      <VotingSection />

      {/* About Shaghaf team */}
      <section className="space-y-3">
        <Button
          type="button"
          variant="outline"
          className="w-full h-auto py-4 justify-center bg-white border-primary/30 hover:border-accent hover:bg-accent/5 rounded-2xl"
          onClick={() => setCitizenView('about')}
        >
          <span className="flex items-center gap-3">
            <span className="flex items-center justify-center size-10 rounded-lg bg-accent/15">
              <Heart className="size-5 text-accent" />
            </span>
            <span className="text-right">
              <span className="block text-sm font-bold text-primary">من نحن - فريق شغف</span>
              <span className="block text-xs text-muted-foreground">تعرف على الفريق وراء التطبيق</span>
            </span>
          </span>
        </Button>
      </section>

      <Footer variant="default" />
    </div>
  )
}
