'use client'

import { useCallback, useEffect, useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { AdminRequestsTable } from '@/components/admin/admin-requests-table'
import { useAppStore } from '@/store/use-app-store'
import type { RequestDTO } from '@/lib/types'
import { Store, FileClock, CheckCircle2 } from 'lucide-react'

type Stats = {
  reviewing: number
  pending: number
  completed: number
}

function computeStats(requests: RequestDTO[]): Stats {
  return {
    reviewing: requests.filter((r) => r.status === 'reviewing').length,
    pending: requests.filter(
      (r) => r.status === 'pending_fingerprint' || r.status === 'pending_payment_confirm'
    ).length,
    completed: requests.filter((r) => r.status === 'completed').length,
  }
}

export function BusinessDashboard() {
  const city = useAppStore((s) => s.city)
  const [stats, setStats] = useState<Stats>({ reviewing: 0, pending: 0, completed: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const fetchStats = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      params.set('city', city || 'all')
      params.set('status', 'all')
      params.set('search', '')
      const res = await fetch(`/api/admin/requests?${params.toString()}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل تحميل الإحصائيات')
      setStats(computeStats(data.requests || []))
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
          <Store className="size-5 sm:size-6 text-accent shrink-0" />
          <span>لوحة أدمن السجل التجاري</span>
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1">
          إدارة طلبات السجل التجاري: فتح محل، تجديد سجل، تعديل، أو إلغاء.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription className="font-semibold">{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <StatCard
          label="محلات جديدة"
          value={stats.reviewing}
          loading={loading}
          icon={<Store className="size-5 text-primary" />}
          hint="قيد المراجعة"
        />
        <StatCard
          label="تجديد سجل"
          value={stats.pending}
          loading={loading}
          icon={<FileClock className="size-5 text-primary" />}
          hint="قيد المعالجة"
        />
        <StatCard
          label="تم إصدار"
          value={stats.completed}
          loading={loading}
          icon={<CheckCircle2 className="size-5 text-primary" />}
          hint="سجلات مكتملة"
        />
      </div>

      <AdminRequestsTable
        title="طلبات السجل التجاري"
        fixedServiceCode="BUSINESS"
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
  hint,
}: {
  label: string
  value: number
  loading: boolean
  icon: React.ReactNode
  hint?: string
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
              <div className="text-2xl sm:text-3xl font-bold text-primary leading-none">
                {value.toLocaleString('ar')}
              </div>
              <div className="text-xs sm:text-sm text-muted-foreground mt-2 font-medium">{label}</div>
              {hint && <div className="text-[11px] sm:text-xs text-muted-foreground/70 mt-0.5">{hint}</div>}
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
