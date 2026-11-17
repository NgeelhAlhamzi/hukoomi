'use client'

import { useCallback, useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AdminRequestsTable } from '@/components/admin/admin-requests-table'
import { useAppStore } from '@/store/use-app-store'
import { CURRENCY } from '@/lib/constants'
import { Users, FileText, CalendarClock, Coins, BarChart3 } from 'lucide-react'

type StatsData = {
  users: number
  requests: number
  todayRequests: number
  revenue: number
}

type ChartPoint = { day: string; count: number }

export function GeneralDashboard() {
  const city = useAppStore((s) => s.city)
  const [stats, setStats] = useState<StatsData | null>(null)
  const [chart, setChart] = useState<ChartPoint[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const fetchStats = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch(`/api/admin/stats?city=${encodeURIComponent(city || 'all')}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل تحميل الإحصائيات')
      setStats(data.stats)
      setChart(data.chart || [])
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [city])

  useEffect(() => {
    fetchStats()
  }, [fetchStats, refreshKey])

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg sm:text-2xl font-bold text-primary flex items-center gap-2">
          <BarChart3 className="size-5 sm:size-6 text-accent shrink-0" />
          <span>لوحة الأدمن العام</span>
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1">
          إحصائيات شاملة لكل الخدمات والمستخدمين والمكاتب.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription className="font-semibold">{error}</AlertDescription>
        </Alert>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          label="عدد المستخدمين"
          value={loading || !stats ? '—' : stats.users.toLocaleString('ar')}
          loading={loading}
          icon={<Users className="size-5 text-primary" />}
        />
        <StatCard
          label="عدد الطلبات"
          value={loading || !stats ? '—' : stats.requests.toLocaleString('ar')}
          loading={loading}
          icon={<FileText className="size-5 text-primary" />}
        />
        <StatCard
          label="طلبات اليوم"
          value={loading || !stats ? '—' : stats.todayRequests.toLocaleString('ar')}
          loading={loading}
          icon={<CalendarClock className="size-5 text-primary" />}
        />
        <StatCard
          label="إيرادات اليوم"
          value={loading || !stats ? '—' : `${stats.revenue.toLocaleString('ar')} ${CURRENCY}`}
          loading={loading}
          icon={<Coins className="size-5 text-primary" />}
        />
      </div>

      {/* Bar chart */}
      <Card className="border-border shadow-sm">
        <CardHeader className="border-b bg-secondary/40">
          <CardTitle className="flex items-center gap-2 text-primary">
            <BarChart3 className="size-5 text-accent" />
            الطلبات في آخر 7 أيام
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          {loading ? (
            <Skeleton className="h-[260px] w-full" />
          ) : chart.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">لا توجد بيانات كافية</div>
          ) : (
            <div className="w-full h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart} margin={{ top: 10, right: 8, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                  <XAxis
                    dataKey="day"
                    tick={{ fontSize: 12, fill: '#6b7280', fontFamily: 'var(--font-cairo)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: '#6b7280' }}
                    axisLine={false}
                    tickLine={false}
                    width={36}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(11,61,46,0.05)' }}
                    contentStyle={{
                      background: '#ffffff',
                      border: '1px solid #e5e7eb',
                      borderRadius: '8px',
                      fontFamily: 'var(--font-cairo)',
                      fontSize: '13px',
                    }}
                    labelStyle={{ color: '#0B3D2E', fontWeight: 600 }}
                    formatter={(value: number) => [`${value} طلب`, 'العدد']}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={64}>
                    {chart.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={entry.count > 0 ? '#0B3D2E' : '#D4AF37'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent requests */}
      <AdminRequestsTable
        title="أحدث الطلبات"
        refreshKey={refreshKey}
        onMutated={() => setRefreshKey((n) => n + 1)}
      />
    </div>
  )
}

function StatCard({
  label,
  value,
  loading,
  icon,
}: {
  label: string
  value: string | number
  loading: boolean
  icon: React.ReactNode
}) {
  return (
    <Card className="border-border shadow-sm bg-white">
      <CardContent className="p-5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          {loading ? (
            <>
              <Skeleton className="h-9 w-20 mb-2" />
              <Skeleton className="h-4 w-24" />
            </>
          ) : (
            <>
              <div className="text-xl sm:text-3xl font-bold text-primary leading-none truncate">{value}</div>
              <div className="text-xs sm:text-sm text-muted-foreground mt-2 font-medium">{label}</div>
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
