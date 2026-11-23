'use client'

import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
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
import {
  UserCheck,
  Check,
  X,
  Loader2,
  Clock,
  Phone,
  IdCard,
  MapPin,
  CalendarClock,
} from 'lucide-react'

type WaitlistUser = {
  id: string
  name: string
  phone: string
  idNumber: string | null
  city: string
  createdAt: string
}

export function WaitlistPanel() {
  const { toast } = useToast()
  const [pending, setPending] = useState<WaitlistUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [rowLoading, setRowLoading] = useState<string | null>(null)

  const fetchPending = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/admin/waitlist')
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل تحميل قائمة الانتظار')
      setPending(data.pending || [])
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchPending()
  }, [fetchPending])

  async function handleAction(userId: string, action: 'approve' | 'reject') {
    setRowLoading(userId + action)
    try {
      const res = await fetch('/api/admin/waitlist', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, action }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'فشل تنفيذ الإجراء')
      toast({
        title: action === 'approve' ? 'تم قبول الحساب' : 'تم رفض الحساب',
        description: action === 'approve' ? 'تم تفعيل الحساب وإرسال إشعار للمواطن' : 'تم رفض طلب التسجيل',
      })
      await fetchPending()
    } catch (err) {
      toast({
        title: 'خطأ',
        description: (err as Error).message,
        variant: 'destructive',
      })
    } finally {
      setRowLoading(null)
    }
  }

  const count = pending.length

  return (
    <Card className="w-full border-border shadow-sm rounded-2xl">
      <CardHeader className="border-b bg-secondary/40">
        <CardTitle className="flex items-center gap-2 text-primary">
          <UserCheck className="size-5 text-accent" />
          قائمة الانتظار
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3 sm:p-4 space-y-4">
        {/* Alert (only when count>0) */}
        {!loading && count > 0 && (
          <Alert className="bg-accent/15 border-accent/40 text-primary">
            <Clock className="size-4 text-accent" />
            <AlertDescription className="font-semibold text-primary">
              عندك {count.toLocaleString('ar')} حسابات جديدة في الانتظار
            </AlertDescription>
          </Alert>
        )}

        {/* Error */}
        {error && (
          <Alert variant="destructive">
            <AlertDescription className="font-semibold">{error}</AlertDescription>
          </Alert>
        )}

        {/* Mobile: stacked cards */}
        <div className="space-y-3 lg:hidden">
          {loading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-32 rounded-xl" />
            ))
          ) : pending.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <UserCheck className="size-10 mx-auto mb-2 opacity-40" />
              <div className="font-semibold">لا توجد حسابات في الانتظار</div>
            </div>
          ) : (
            pending.map((u) => (
              <div
                key={u.id}
                className="rounded-xl border border-border bg-white p-3 space-y-2.5 shadow-sm"
              >
                <div className="font-bold text-primary text-sm leading-tight">
                  {u.name}
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  <div className="bg-secondary rounded-md px-2 py-1.5 flex items-center gap-1.5">
                    <Phone className="size-3 text-muted-foreground shrink-0" />
                    <span className="font-mono text-foreground truncate">{u.phone}</span>
                  </div>
                  <div className="bg-secondary rounded-md px-2 py-1.5 flex items-center gap-1.5">
                    <MapPin className="size-3 text-muted-foreground shrink-0" />
                    <span className="font-semibold text-foreground truncate">{u.city}</span>
                  </div>
                  <div className="bg-secondary rounded-md px-2 py-1.5 flex items-center gap-1.5">
                    <IdCard className="size-3 text-muted-foreground shrink-0" />
                    <span className="font-mono text-foreground truncate">{u.idNumber || '—'}</span>
                  </div>
                  <div className="bg-secondary rounded-md px-2 py-1.5 flex items-center gap-1.5">
                    <CalendarClock className="size-3 text-muted-foreground shrink-0" />
                    <span className="text-foreground truncate">
                      {new Date(u.createdAt).toLocaleDateString('ar')}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => handleAction(u.id, 'approve')}
                    disabled={rowLoading === u.id + 'approve' || rowLoading === u.id + 'reject'}
                    className="h-8 text-xs"
                  >
                    {rowLoading === u.id + 'approve' ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Check className="size-3.5" />
                    )}
                    قبول
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={() => handleAction(u.id, 'reject')}
                    disabled={rowLoading === u.id + 'approve' || rowLoading === u.id + 'reject'}
                    className="h-8 text-xs"
                  >
                    {rowLoading === u.id + 'reject' ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <X className="size-3.5" />
                    )}
                    رفض
                  </Button>
                </div>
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
                <TableHead className="font-semibold text-primary">رقم الجوال</TableHead>
                <TableHead className="font-semibold text-primary">رقم الهوية</TableHead>
                <TableHead className="font-semibold text-primary">المدينة</TableHead>
                <TableHead className="font-semibold text-primary">تاريخ التسجيل</TableHead>
                <TableHead className="font-semibold text-primary">إجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={6}>
                      <Skeleton className="h-8 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : pending.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                    <UserCheck className="size-10 mx-auto mb-2 opacity-40" />
                    <div className="font-semibold">لا توجد حسابات في الانتظار</div>
                  </TableCell>
                </TableRow>
              ) : (
                pending.map((u) => (
                  <TableRow key={u.id} className="border-border">
                    <TableCell className="font-semibold text-primary">{u.name}</TableCell>
                    <TableCell className="font-mono text-xs">{u.phone}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {u.idNumber || '—'}
                    </TableCell>
                    <TableCell className="text-sm">{u.city}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(u.createdAt).toLocaleDateString('ar')}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleAction(u.id, 'approve')}
                          disabled={rowLoading === u.id + 'approve' || rowLoading === u.id + 'reject'}
                          className="h-8 text-xs"
                        >
                          {rowLoading === u.id + 'approve' ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Check className="size-3.5" />
                          )}
                          قبول
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          onClick={() => handleAction(u.id, 'reject')}
                          disabled={rowLoading === u.id + 'approve' || rowLoading === u.id + 'reject'}
                          className="h-8 text-xs"
                        >
                          {rowLoading === u.id + 'reject' ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <X className="size-3.5" />
                          )}
                          رفض
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}
