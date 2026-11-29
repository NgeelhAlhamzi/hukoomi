'use client'

import { useEffect, useState, useCallback } from 'react'
import type { NotificationDTO } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import {
  CheckCircle2, XCircle, Clock, PackageCheck, Coins, Bell, CheckCheck,
  BellOff, ArrowRight,
} from 'lucide-react'
import { useAppStore } from '@/store/use-app-store'

const TYPE_META: Record<string, { icon: typeof Bell; color: string; bg: string }> = {
  accepted: { icon: CheckCircle2, color: 'text-green-700', bg: 'bg-green-100' },
  rejected: { icon: XCircle, color: 'text-red-700', bg: 'bg-red-100' },
  expiring: { icon: Clock, color: 'text-yellow-700', bg: 'bg-yellow-100' },
  ready: { icon: PackageCheck, color: 'text-green-700', bg: 'bg-green-100' },
  payment_confirmed: { icon: Coins, color: 'text-yellow-700', bg: 'bg-yellow-100' },
  info: { icon: Bell, color: 'text-emerald-700', bg: 'bg-emerald-100' },
}

function timeAgo(iso: string): string {
  const date = new Date(iso)
  const now = Date.now()
  const diff = Math.floor((now - date.getTime()) / 1000)
  if (diff < 60) return 'الآن'
  if (diff < 3600) return `قبل ${Math.floor(diff / 60)} دقيقة`
  if (diff < 86400) return `قبل ${Math.floor(diff / 3600)} ساعة`
  if (diff < 604800) return `قبل ${Math.floor(diff / 86400)} يوم`
  return date.toLocaleDateString('ar')
}

export function CitizenNotifications() {
  const { toast } = useToast()
  const [notifications, setNotifications] = useState<NotificationDTO[]>([])
  const [loading, setLoading] = useState(true)
  const [markingAll, setMarkingAll] = useState(false)

  const fetchNotifications = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/citizen/notifications')
      const data = await res.json()
      setNotifications(data.notifications || [])
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchNotifications()
  }, [fetchNotifications])

  // When the page opens and there are unread notifications, mark them all as read
  // automatically (the badge on the bell should disappear).
  useEffect(() => {
    if (!loading && notifications.some((n) => !n.read)) {
      fetch('/api/citizen/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAllRead: true }),
        credentials: 'same-origin',
      }).then(() => {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
      }).catch(() => { /* ignore */ })
    }
  }, [loading, notifications])

  async function markRead(id: string) {
    try {
      await fetch('/api/citizen/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId: id }),
      })
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
      )
    } catch {
      toast({ title: 'تعذر التحديث', variant: 'destructive' })
    }
  }

  async function markAllRead() {
    setMarkingAll(true)
    try {
      await fetch('/api/citizen/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAllRead: true }),
      })
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
      toast({ title: 'تم تعليم الكل كمقروء' })
    } catch {
      toast({ title: 'تعذر التحديث', variant: 'destructive' })
    } finally {
      setMarkingAll(false)
    }
  }

  const unreadCount = notifications.filter((n) => !n.read).length

  return (
    <div className="mx-auto max-w-3xl px-4 py-4 space-y-4">
      <Button variant="ghost" onClick={() => useAppStore.getState().setCitizenView('home')} className="h-9 -mr-2 mb-1">
        <ArrowRight className="size-4" /> رجوع
      </Button>
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-primary">الإشعارات</h1>
        <Button
          variant="outline"
          size="sm"
          onClick={markAllRead}
          disabled={markingAll || unreadCount === 0}
          className="h-9 bg-white"
        >
          <CheckCheck className="size-4" /> تعليم الكل كمقروء
        </Button>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <Card className="bg-white">
          <CardContent className="p-8 flex flex-col items-center text-center gap-3">
            <span className="flex items-center justify-center size-16 rounded-full bg-secondary">
              <BellOff className="size-8 text-muted-foreground" />
            </span>
            <p className="font-bold text-primary">لا توجد إشعارات</p>
            <p className="text-sm text-muted-foreground">
              ستظهر هنا إشعارات طلباتك وتحديثاتها.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => {
            const meta = TYPE_META[n.type] || TYPE_META.info
            const Icon = meta.icon
            return (
              <Card
                key={n.id}
                className={cn(
                  'bg-white cursor-pointer transition-all hover:border-accent',
                  !n.read && 'border-accent/40 bg-accent/5',
                )}
                onClick={() => !n.read && markRead(n.id)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        'flex items-center justify-center size-10 rounded-lg shrink-0',
                        meta.bg,
                      )}
                    >
                      <Icon className={cn('size-5', meta.color)} />
                    </span>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold text-primary leading-tight">{n.title}</p>
                        {!n.read && (
                          <span className="size-2 rounded-full bg-accent shrink-0 mt-1.5" aria-label="غير مقروء" />
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">{n.body}</p>
                      <p className="text-[11px] text-muted-foreground/70 pt-1">{timeAgo(n.createdAt)}</p>
                    </div>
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
