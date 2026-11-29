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
import { Search, ChevronLeft, MapPin, BadgeCheck, Clock, FileSearch, ShieldAlert, Building2, ArrowLeft, Heart, MessageSquareWarning, X } from 'lucide-react'

function TypeTag({ type }: { type: ServiceDTO['type'] }) {
  if (type === 'online_full') {
    return <Badge className="bg-green-100 text-green-800 border-green-300 hover:bg-green-100">أونلاين بالكامل</Badge>
  }
  return <Badge className="bg-yellow-100 text-yellow-800 border-yellow-300 hover:bg-yellow-100">حضور مرة واحدة</Badge>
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
  const [searchResults, setSearchResults] = useState<ServiceDTO[] | null>(null)
  const [searching, setSearching] = useState(false)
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

  // Debounced server-side search — calls /api/services?search=xxx
  useEffect(() => {
    const trimmed = search.trim()
    if (!trimmed) {
      setSearchResults(null)
      setSearching(false)
      return
    }
    setSearching(true)
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/services?search=${encodeURIComponent(trimmed)}`, { credentials: 'same-origin' })
        const data = await res.json()
        setSearchResults(data.services || [])
      } catch {
        setSearchResults([])
      } finally {
        setSearching(false)
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  // `filtered` is what we render: search results if searching, otherwise all services
  const filtered = searchResults !== null ? searchResults : services

  const featured = services.slice(0, 3)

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
        {searching && (
          <div className="absolute left-9 top-1/2 -translate-y-1/2">
            <div className="size-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </div>

      {/* No search results */}
      {searchResults !== null && !searching && filtered.length === 0 && (
        <Card className="bg-white">
          <CardContent className="p-8 flex flex-col items-center text-center gap-3">
            <span className="flex items-center justify-center size-14 rounded-full bg-secondary">
              <FileSearch className="size-7 text-muted-foreground" />
            </span>
            <p className="font-bold text-primary">ما لقينا خدمة بهذا الاسم</p>
            <Button variant="outline" size="sm" onClick={() => setSearch('')}>
              عرض كل الخدمات
            </Button>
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
            {featured.map((s) => (
              <button
                key={s.code}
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
                      <TypeTag type={s.type} />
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

      {/* Quick services */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-primary">خدمات سريعة</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Dialog open={trackOpen} onOpenChange={setTrackOpen}>
            <Button
              type="button"
              variant="outline"
              className="h-auto py-4 justify-start bg-white border-primary/20 hover:border-accent hover:bg-accent/5"
              onClick={() => setTrackOpen(true)}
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
            <DialogContent>
              <DialogHeader>
                <DialogTitle>استعلام عن طلب</DialogTitle>
                <DialogDescription>أدخل رقم التتبع الذي حصلت عليه عند تقديم الطلب.</DialogDescription>
              </DialogHeader>
              <Input
                value={trackingInput}
                onChange={(e) => setTrackingInput(e.target.value)}
                placeholder="مثال: PASS-AB12CD"
                className="h-11"
              />
              <DialogFooter>
                <Button variant="outline" onClick={() => setTrackOpen(false)}>إلغاء</Button>
                <Button onClick={submitTracking}>بحث</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Button
            type="button"
            variant="outline"
            className="h-auto py-4 justify-start bg-white border-primary/20 hover:border-accent hover:bg-accent/5"
            onClick={() => {
              const traffic = services.find((s) => s.code === 'TRAFFIC')
              if (traffic) selectService('TRAFFIC')
            }}
          >
            <span className="flex items-center gap-3">
              <span className="flex items-center justify-center size-10 rounded-lg bg-primary/10">
                <ShieldAlert className="size-5 text-primary" />
              </span>
              <span className="text-right">
                <span className="block text-sm font-bold text-primary">مخالفاتي</span>
                <span className="block text-xs text-muted-foreground">استعلام عن المخالفات</span>
              </span>
            </span>
          </Button>

          <Sheet>
            <SheetTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="h-auto py-4 justify-start bg-white border-primary/20 hover:border-accent hover:bg-accent/5"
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
            </SheetTrigger>
            <SheetContent side="bottom" className="max-h-[80vh] overflow-y-auto">
              <SheetHeader>
                <SheetTitle>مكاتب {city}</SheetTitle>
                <SheetDescription>قائمة المكاتب الحكومية المعتمدة في مدينتك.</SheetDescription>
              </SheetHeader>
              <div className="px-4 pb-6 space-y-3">
                {cityOffices.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">لا توجد مكاتب معروضة في مدينتك.</p>
                ) : (
                  cityOffices.map((o) => (
                    <Card key={o.id} className="bg-white">
                      <CardContent className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-bold text-sm text-primary leading-snug">{o.name}</p>
                          {o.confirmed && (
                            <Badge className="bg-green-100 text-green-800 border-green-300 hover:bg-green-100 shrink-0">
                              <BadgeCheck className="size-3" /> مؤكد
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          <MapPin className="size-3.5" /> {o.address}
                        </p>
                        {o.manager && (
                          <p className="text-xs text-muted-foreground">المسؤول: {o.manager}</p>
                        )}
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </SheetContent>
          </Sheet>

          <Button
            type="button"
            variant="outline"
            className="h-auto py-4 justify-start bg-white border-primary/20 hover:border-accent hover:bg-accent/5"
            onClick={() => setCitizenView('complaints')}
          >
            <span className="flex items-center gap-3">
              <span className="flex items-center justify-center size-10 rounded-lg bg-primary/10">
                <MessageSquareWarning className="size-5 text-primary" />
              </span>
              <span className="text-right">
                <span className="block text-sm font-bold text-primary">قدّم شكوى أو اقتراح</span>
                <span className="block text-xs text-muted-foreground">صوتك يوصلنا بكل سرية</span>
              </span>
            </span>
          </Button>
        </div>
      </section>

      {/* Services directory */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-primary">كل الخدمات</h2>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-24 rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {filtered.map((s) => (
              <Card
                key={s.code}
                className="bg-white hover:border-accent transition-colors cursor-pointer"
                onClick={() => selectService(s.code)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex items-center justify-center size-12 rounded-xl bg-primary/10 shrink-0">
                      <ServiceIcon name={s.iconName} className="size-6 text-primary" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div>
                          <p className="font-bold text-sm text-primary leading-tight">{s.name}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{s.duration}</p>
                        </div>
                        <TypeTag type={s.type} />
                      </div>
                      <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3.5" /> {s.duration}
                        </span>
                        {s.validity && (
                          <span className="inline-flex items-center gap-1">
                            <BadgeCheck className="size-3.5" /> {s.validity}
                          </span>
                        )}
                      </div>
                      <p className={cn('text-xs mt-1', s.price === 'يتم التأكيد من المكتب' ? 'text-muted-foreground' : 'text-primary font-semibold')}>
                        {s.price}
                      </p>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-xs text-muted-foreground">
                          {(SERVICE_STEPS[s.code]?.online.length || 0) + (SERVICE_STEPS[s.code]?.inPerson.length || 0)} خطوات
                        </span>
                        <Button variant="ghost" size="sm" className="text-accent hover:text-accent hover:bg-accent/10 h-9">
                          عرض التفاصيل
                          <ArrowLeft className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
            {filtered.length === 0 && !loading && (
              <p className="text-sm text-muted-foreground text-center py-8">لا توجد خدمات مطابقة لبحثك.</p>
            )}
          </div>
        )}
      </section>

      {/* Office info section */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-primary">مكاتب {city}</h2>
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-28 rounded-xl" />
            ))}
          </div>
        ) : cityOffices.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">لا توجد مكاتب معروضة في {city}.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {cityOffices.map((o) => (
              <Card key={o.id} className="bg-white">
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-sm text-primary leading-snug">{o.name}</p>
                    {o.confirmed ? (
                      <Badge className="bg-green-100 text-green-800 border-green-300 hover:bg-green-100 shrink-0">
                        <BadgeCheck className="size-3" /> مؤكد
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="shrink-0">قيد التأكيد</Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <MapPin className="size-3.5" /> {o.address}
                  </p>
                  {o.notes && (
                    <p className="text-xs text-muted-foreground leading-relaxed">{o.notes}</p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Office info boxes (Section 4 requirement) */}
        {cityOffices.length > 0 && <OfficeInfoBoxes />}
      </section>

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
