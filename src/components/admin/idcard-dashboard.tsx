'use client'

import { useCallback, useEffect, useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { IdCardDashboardTable } from '@/components/admin/idcard-dashboard-table'
import { IdCard, PackageCheck, CheckCircle2, Clock, XCircle, Eye, RotateCcw } from 'lucide-react'

type Stats = {
  total: number
  pending_review: number
  under_review: number
  approved: number
  rejected: number
  ready_for_pickup: number
  completed: number
  returned_for_correction: number
}

function StatCard({
  label, value, loading, icon, hint, color,
}: {
  label: string
  value: number
  loading: boolean
  icon: React.ReactNode
  hint?: string
  color: string
}) {
  return (
    <Card className="border-border shadow-sm bg-white">
      <CardContent className="p-4 sm:p-5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          {loading ? (
            <>
              <Skeleton className="h-9 w-20 mb-2" />
              <Skeleton className="h-4 w-24" />
            </>
          ) : (
            <>
              <div className="text-2xl sm:text-3xl font-bold text-primary leading-none">
                {value.toLocaleString('ar')}
              </div>
              <div className="text-xs sm:text-sm text-muted-foreground mt-2 font-medium">{label}</div>
              {hint && <div className="text-[11px] sm:text-xs text-muted-foreground/70 mt-0.5">{hint}</div>}
            </>
          )}
        </div>
        <div className={`size-12 rounded-full border-2 flex items-center justify-center shrink-0 ${color}`}>
          {icon}
        </div>
      </CardContent>
    </Card>
  )
}

export function IdCardDashboard() {
  const [stats, setStats] = useState<Stats>({
    total: 0, pending_review: 0, under_review: 0, approved: 0,
    rejected: 0, ready_for_pickup: 0, completed: 0, returned_for_correction: 0,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const fetchStats = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/admin/idcard-stats')
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل تحميل الإحصائيات')
      setStats(data.stats)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchStats()
  }, [fetchStats, refreshKey])

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg sm:text-2xl font-bold text-primary flex items-center gap-2">
          <IdCard className="size-5 sm:size-6 text-accent shrink-0" />
          <span>لوحة أدمن الأحوال - البطاقة الشخصية</span>
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1">
          إدارة طلبات البطاقة الشخصية. تشمل إصدار أول مرة، تجديد، بدل فاقد، وبدل تالف.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription className="font-semibold">{error}</AlertDescription>
        </Alert>
      )}

      {/* Stats grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard
          label="إجمالي البطاقة"
          value={stats.total}
          loading={loading}
          icon={<IdCard className="size-5 text-primary" />}
          hint="كل الطلبات"
          color="bg-accent/20 border-accent"
        />
        <StatCard
          label="قيد المراجعة"
          value={stats.pending_review}
          loading={loading}
          icon={<Clock className="size-5 text-primary" />}
          hint="بانتظار المراجعة"
          color="bg-yellow-100 border-yellow-300"
        />
        <StatCard
          label="تحت المراجعة"
          value={stats.under_review}
          loading={loading}
          icon={<Eye className="size-5 text-primary" />}
          hint="يتم مراجعتها"
          color="bg-blue-100 border-blue-300"
        />
        <StatCard
          label="مقبولة"
          value={stats.approved}
          loading={loading}
          icon={<CheckCircle2 className="size-5 text-primary" />}
          hint="تم القبول"
          color="bg-green-100 border-green-300"
        />
        <StatCard
          label="جاهزة للاستلام"
          value={stats.ready_for_pickup}
          loading={loading}
          icon={<PackageCheck className="size-5 text-primary" />}
          hint="جاهزة للتسليم"
          color="bg-teal-100 border-teal-300"
        />
        <StatCard
          label="مكتملة"
          value={stats.completed}
          loading={loading}
          icon={<CheckCircle2 className="size-5 text-primary" />}
          hint="تم التسليم"
          color="bg-green-100 border-green-300"
        />
        <StatCard
          label="مرفوضة"
          value={stats.rejected}
          loading={loading}
          icon={<XCircle className="size-5 text-primary" />}
          hint="تم رفضها"
          color="bg-red-100 border-red-300"
        />
        <StatCard
          label="مرتجعة للتصحيح"
          value={stats.returned_for_correction}
          loading={loading}
          icon={<RotateCcw className="size-5 text-primary" />}
          hint="تحتاج تصحيح"
          color="bg-orange-100 border-orange-300"
        />
      </div>

      {/* Requests table with full workflow */}
      <IdCardDashboardTable
        refreshKey={refreshKey}
        onMutated={() => setRefreshKey((n) => n + 1)}
      />
    </div>
  )
}
