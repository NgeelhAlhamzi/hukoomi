'use client'

import { useCallback, useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import {
  Eye,
  Users,
  CalendarDays,
  TrendingUp,
  MapPin,
  Smartphone,
  Clock,
  FileText,
  ShieldCheck,
} from 'lucide-react'

type GuestVisit = {
  id: string
  sessionId: string
  city: string
  pages: string[]
  duration: number | null
  deviceType: string
  entryTime: string
}

type GuestStats = {
  totalVisits: number
  todayVisits: number
  topPage: string
  visits: GuestVisit[]
}

function formatDuration(seconds: number | null): string {
  if (seconds === null || seconds < 0) return '—'
  if (seconds < 60) return `${seconds.toLocaleString('ar')}ث`
  const minutes = Math.floor(seconds / 60)
  const remaining = seconds % 60
  if (remaining === 0) return `${minutes.toLocaleString('ar')}د`
  return `${minutes.toLocaleString('ar')}د ${remaining.toLocaleString('ar')}ث`
}

export function GuestVisitorsPanel() {
  const { toast } = useToast()
  const [stats, setStats] = useState<GuestStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchStats = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/admin/guests')
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل تحميل بيانات الزوار')
      setStats(data)
    } catch (err) {
      setError((err as Error).message)
      toast({
        title: 'خطأ',
        description: (err as Error).message,
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    fetchStats()
  }, [fetchStats])

  const visits = stats?.visits || []

  return (
    <Card className="w-full border-border shadow-sm rounded-2xl">
      <CardHeader className="border-b bg-secondary/40">
        <CardTitle className="flex items-center gap-2 text-primary">
          <Eye className="size-5 text-accent" />
          الزوار بدون تسجيل
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3 sm:p-4 space-y-4">
        {/* Privacy alert */}
        <Alert className="bg-primary/5 border-primary/30 text-primary">
          <ShieldCheck className="size-4 text-primary" />
          <AlertDescription className="font-semibold text-primary">
            هذه زيارات بدون تسجيل، لا تظهر أسماء أو أرقام، فقط إحصائيات لتحسين التطبيق
          </AlertDescription>
        </Alert>

        {/* Error */}
        {error && (
          <Alert variant="destructive">
            <AlertDescription className="font-semibold">{error}</AlertDescription>
          </Alert>
        )}

        {/* Stat cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <StatCard
            label="زوار اليوم"
            value={loading ? null : (stats?.todayVisits ?? 0).toLocaleString('ar')}
            icon={<CalendarDays className="size-5 text-accent" />}
            tone="primary"
          />
          <StatCard
            label="إجمالي الزوار"
            value={loading ? null : (stats?.totalVisits ?? 0).toLocaleString('ar')}
            icon={<Users className="size-5 text-accent" />}
            tone="primary"
          />
          <StatCard
            label="أكثر خدمة فُتحت"
            value={loading ? null : (stats?.topPage || '—')}
            icon={<TrendingUp className="size-5 text-accent" />}
            tone="accent"
            truncate
          />
        </div>

        {/* Section heading */}
        <div className="flex items-center gap-2 text-sm font-semibold text-primary px-1">
          <FileText className="size-4 text-accent" />
          آخر الزيارات
        </div>

        {/* Mobile: stacked cards */}
        <div className="space-y-3 lg:hidden">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-32 rounded-xl" />
            ))
          ) : visits.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Eye className="size-10 mx-auto mb-2 opacity-40" />
              <div className="font-semibold">لا توجد زيارات بعد</div>
            </div>
          ) : (
            visits.map((v) => <VisitMobileCard key={v.id} visit={v} />)
          )}
        </div>

        {/* Desktop: table */}
        <div className="hidden lg:block rounded-lg border border-border bg-white overflow-hidden">
          <Table>
            <TableHeader className="bg-secondary">
              <TableRow className="border-border">
                <TableHead className="font-semibold text-primary">رقم الجلسة المؤقت</TableHead>
                <TableHead className="font-semibold text-primary">المدينة</TableHead>
                <TableHead className="font-semibold text-primary">الصفحات</TableHead>
                <TableHead className="font-semibold text-primary">مدة الزيارة</TableHead>
                <TableHead className="font-semibold text-primary">نوع الجوال</TableHead>
                <TableHead className="font-semibold text-primary">التاريخ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={6}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : visits.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                    <Eye className="size-10 mx-auto mb-2 opacity-40" />
                    <div className="font-semibold">لا توجد زيارات بعد</div>
                  </TableCell>
                </TableRow>
              ) : (
                visits.map((v) => <VisitTableRow key={v.id} visit={v} />)
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}

function StatCard({
  label,
  value,
  icon,
  tone,
  truncate,
}: {
  label: string
  value: string | null
  icon: React.ReactNode
  tone: 'primary' | 'accent'
  truncate?: boolean
}) {
  return (
    <div
      className={cn(
        'rounded-xl border p-3 flex items-center gap-3',
        tone === 'primary'
          ? 'bg-white border-border'
          : 'bg-accent/10 border-accent/30',
      )}
    >
      <span
        className={cn(
          'flex items-center justify-center size-11 rounded-lg shrink-0',
          tone === 'primary' ? 'bg-primary/10' : 'bg-accent/20',
        )}
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[11px] text-muted-foreground">{label}</div>
        {value === null ? (
          <Skeleton className="h-6 w-16 mt-1" />
        ) : (
          <div
            className={cn(
              'text-lg font-bold text-primary leading-tight',
              truncate && 'truncate',
            )}
            title={truncate ? value : undefined}
          >
            {value}
          </div>
        )}
      </div>
    </div>
  )
}

function VisitMobileCard({ visit }: { visit: GuestVisit }) {
  const pagesText = visit.pages.length > 0 ? visit.pages.join('، ') : '—'
  return (
    <div className="rounded-xl border border-border bg-white p-3 space-y-2.5 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-[11px] text-muted-foreground">رقم الجلسة المؤقت</div>
          <div className="font-mono text-xs font-bold text-accent truncate" dir="ltr">
            {visit.sessionId}
          </div>
        </div>
        <div className="shrink-0 text-left">
          <div className="text-[11px] text-muted-foreground">مدة الزيارة</div>
          <div className="text-sm font-bold text-primary flex items-center gap-1 justify-end">
            <Clock className="size-3.5 text-muted-foreground" />
            {formatDuration(visit.duration)}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-xs">
        <div className="bg-secondary rounded-md px-2 py-1.5 min-w-0">
          <div className="text-muted-foreground text-[10px]">المدينة</div>
          <div className="font-semibold text-foreground truncate flex items-center gap-1">
            <MapPin className="size-3 text-muted-foreground shrink-0" />
            {visit.city}
          </div>
        </div>
        <div className="bg-secondary rounded-md px-2 py-1.5 min-w-0">
          <div className="text-muted-foreground text-[10px]">نوع الجوال</div>
          <div className="font-semibold text-foreground truncate flex items-center gap-1">
            <Smartphone className="size-3 text-muted-foreground shrink-0" />
            {visit.deviceType}
          </div>
        </div>
      </div>

      <div className="bg-secondary rounded-md px-2 py-1.5 text-xs min-w-0">
        <div className="text-muted-foreground text-[10px]">الصفحات</div>
        <div className="font-semibold text-foreground truncate">{pagesText}</div>
      </div>

      <div className="text-[11px] text-muted-foreground">
        {new Date(visit.entryTime).toLocaleDateString('ar')}
      </div>
    </div>
  )
}

function VisitTableRow({ visit }: { visit: GuestVisit }) {
  const pagesText = visit.pages.length > 0 ? visit.pages.join('، ') : '—'
  return (
    <TableRow className="border-border">
      <TableCell className="font-mono text-xs text-accent max-w-[160px] truncate" dir="ltr">
        {visit.sessionId}
      </TableCell>
      <TableCell className="text-sm">
        <span className="inline-flex items-center gap-1">
          <MapPin className="size-3 text-muted-foreground" />
          {visit.city}
        </span>
      </TableCell>
      <TableCell className="text-sm max-w-[220px] truncate" title={pagesText}>
        {pagesText}
      </TableCell>
      <TableCell className="text-sm whitespace-nowrap">
        <span className="inline-flex items-center gap-1">
          <Clock className="size-3 text-muted-foreground" />
          {formatDuration(visit.duration)}
        </span>
      </TableCell>
      <TableCell className="text-sm whitespace-nowrap">
        <span className="inline-flex items-center gap-1">
          <Smartphone className="size-3 text-muted-foreground" />
          {visit.deviceType}
        </span>
      </TableCell>
      <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
        {new Date(visit.entryTime).toLocaleDateString('ar')}
      </TableCell>
    </TableRow>
  )
}
