'use client'

import { useCallback, useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  ThumbsUp,
  Users,
  Target,
  MapPin,
  CalendarClock,
} from 'lucide-react'

type RecentVote = {
  id: string
  name: string
  city: string
  createdAt: string
}

type VotesData = {
  total: number
  target: number
  percent: number
  recent: RecentVote[]
}

export function VotesPanel() {
  const [data, setData] = useState<VotesData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchVotes = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/admin/votes')
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'فشل تحميل بيانات التصويت')
      setData(json)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchVotes()
  }, [fetchVotes])

  const total = data?.total ?? 0
  const target = data?.target ?? 10000
  const percent = data?.percent ?? 0
  const recent = data?.recent ?? []

  return (
    <Card className="w-full border-border shadow-sm rounded-2xl">
      <CardHeader className="border-b bg-secondary/40">
        <CardTitle className="flex items-center gap-2 text-primary">
          <ThumbsUp className="size-5 text-accent" />
          التصويت
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3 sm:p-4 space-y-4">
        {error && (
          <Alert variant="destructive">
            <AlertDescription className="font-semibold">{error}</AlertDescription>
          </Alert>
        )}

        {/* Stat cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          <StatCard
            label="عدد الأصوات الكلي"
            value={loading ? '—' : total.toLocaleString('ar')}
            loading={loading}
            icon={<Users className="size-5 text-primary" />}
          />
          <StatCard
            label={`نسبة الهدف (${target.toLocaleString('ar')} صوت)`}
            value={loading ? '—' : `${percent.toLocaleString('ar')}%`}
            loading={loading}
            icon={<Target className="size-5 text-primary" />}
          >
            <Progress value={Math.min(percent, 100)} className="mt-3 h-2" />
          </StatCard>
        </div>

        {/* Recent voters */}
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-primary flex items-center gap-2 px-1">
            <ThumbsUp className="size-4 text-accent" />
            آخر المصوتين
          </h3>

          {/* Mobile: stacked cards */}
          <div className="space-y-2 lg:hidden">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-16 rounded-xl" />
              ))
            ) : recent.length === 0 ? (
              <div className="text-center py-10 text-muted-foreground">
                <ThumbsUp className="size-10 mx-auto mb-2 opacity-40" />
                <div className="font-semibold">لا توجد أصوات بعد</div>
              </div>
            ) : (
              recent.map((v) => (
                <div
                  key={v.id}
                  className="rounded-xl border border-border bg-white p-3 flex items-center justify-between gap-2 shadow-sm"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-primary text-sm truncate">{v.name}</div>
                    <div className="flex items-center gap-2 mt-1 text-[11px] text-muted-foreground flex-wrap">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3" /> {v.city}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="size-3" />
                        {new Date(v.createdAt).toLocaleDateString('ar')}
                      </span>
                    </div>
                  </div>
                  <ThumbsUp className="size-4 text-accent shrink-0" />
                </div>
              ))
            )}
          </div>

          {/* Desktop: table */}
          <div className="hidden lg:block rounded-lg border border-border bg-white overflow-hidden">
            <Table>
              <TableHeader className="bg-secondary">
                <TableRow className="border-border">
                  <TableHead className="font-semibold text-primary">الاسم</TableHead>
                  <TableHead className="font-semibold text-primary">المدينة</TableHead>
                  <TableHead className="font-semibold text-primary">التاريخ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={3}>
                        <Skeleton className="h-8 w-full" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : recent.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center py-12 text-muted-foreground">
                      <ThumbsUp className="size-10 mx-auto mb-2 opacity-40" />
                      <div className="font-semibold">لا توجد أصوات بعد</div>
                    </TableCell>
                  </TableRow>
                ) : (
                  recent.map((v) => (
                    <TableRow key={v.id} className="border-border">
                      <TableCell className="font-semibold text-primary">{v.name}</TableCell>
                      <TableCell className="text-sm">{v.city}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(v.createdAt).toLocaleDateString('ar')}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function StatCard({
  label,
  value,
  loading,
  icon,
  children,
}: {
  label: string
  value: string | number
  loading: boolean
  icon: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <Card className="border-border shadow-sm bg-white">
      <CardContent className="p-5 flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          {loading ? (
            <>
              <Skeleton className="h-9 w-20 mb-2" />
              <Skeleton className="h-4 w-32" />
            </>
          ) : (
            <>
              <div className="text-xl sm:text-3xl font-bold text-primary leading-none truncate">
                {value}
              </div>
              <div className="text-xs sm:text-sm text-muted-foreground mt-2 font-medium">
                {label}
              </div>
              {children}
            </>
          )}
        </div>
        <div className="size-12 rounded-full bg-accent/20 border-2 border-accent flex items-center justify-center shrink-0">
          {icon}
        </div>
      </CardContent>
    </Card>
  )
}
