'use client'

import { useEffect, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Skeleton } from '@/components/ui/skeleton'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useToast } from '@/hooks/use-toast'
import type { ActivityLogDTO } from '@/lib/types'
import {
  Activity,
  User,
  UserPlus,
  UserX,
  UserCheck,
  Trash2,
  KeyRound,
  Pencil,
  Plus,
  FileText,
  CreditCard,
  Check,
} from 'lucide-react'

const ACTION_LABELS: Record<string, string> = {
  request_accept: 'قبول طلب',
  request_reject: 'رفض طلب',
  request_fingerprint_done: 'تسجيل بصمة',
  request_ready: 'تجهيز طلب',
  request_printed: 'إصدار طلب',
  request_complete: 'إكمال طلب',
  request_confirm_payment: 'تأكيد دفع',
  request_message: 'إرسال رسالة',
  payment_confirm: 'تأكيد دفع',
  user_create: 'إنشاء موظف',
  user_suspend: 'إيقاف حساب',
  user_activate: 'تفعيل حساب',
  user_delete: 'حذف مستخدم',
  password_change: 'تغيير كلمة المرور',
  password_change_admin: 'تغيير كلمة مرور موظف',
  office_edit: 'تعديل مكتب',
  service_create: 'إضافة خدمة',
  service_edit: 'تعديل خدمة',
  service_delete: 'حذف خدمة',
}

const ACTION_ICONS: Record<string, typeof User> = {
  request_accept: Check,
  request_reject: UserX,
  request_fingerprint_done: User,
  request_ready: FileText,
  request_printed: FileText,
  request_complete: FileText,
  request_confirm_payment: CreditCard,
  request_message: FileText,
  payment_confirm: CreditCard,
  user_create: UserPlus,
  user_suspend: UserX,
  user_activate: UserCheck,
  user_delete: Trash2,
  password_change: KeyRound,
  password_change_admin: KeyRound,
  office_edit: Pencil,
  service_create: Plus,
  service_edit: Pencil,
  service_delete: Trash2,
}

function timeAgo(iso: string): string {
  const date = new Date(iso)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMin = Math.floor(diffMs / 60000)
  if (diffMin < 1) return 'الآن'
  if (diffMin < 60) return `منذ ${diffMin} دقيقة`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `منذ ${diffHr} ساعة`
  const diffDay = Math.floor(diffHr / 24)
  if (diffDay < 30) return `منذ ${diffDay} يوم`
  const diffMo = Math.floor(diffDay / 30)
  if (diffMo < 12) return `منذ ${diffMo} شهر`
  return `منذ ${Math.floor(diffMo / 12)} سنة`
}

export function ActivityLog() {
  const { toast } = useToast()
  const [logs, setLogs] = useState<ActivityLogDTO[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const run = async () => {
      setLoading(true)
      setError('')
      try {
        const res = await fetch('/api/admin/activity')
        const data = await res.json()
        if (!active) return
        if (!res.ok) throw new Error(data.error || 'فشل تحميل السجل')
        setLogs(data.logs || [])
      } catch (err) {
        if (!active) return
        setError((err as Error).message)
        toast({
          title: 'تعذر تحميل سجل النشاط',
          description: (err as Error).message,
          variant: 'destructive',
        })
      } finally {
        if (active) setLoading(false)
      }
    }
    run()
    return () => {
      active = false
    }
  }, [toast])

  return (
    <Card className="w-full border-border shadow-sm">
      <CardHeader className="border-b bg-secondary/40">
        <CardTitle className="flex items-center gap-2 text-primary">
          <Activity className="size-5 text-accent" />
          سجل النشاط
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4">
        {error ? (
          <Alert variant="destructive">
            <AlertDescription className="font-semibold">{error}</AlertDescription>
          </Alert>
        ) : loading ? (
          <div className="space-y-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Activity className="size-10 mx-auto mb-2 opacity-40" />
            <div className="font-semibold">لا يوجد نشاط بعد</div>
          </div>
        ) : (
          <ScrollArea className="h-[480px] pr-2 scroll-area">
            <ul className="space-y-2">
              {logs.map((log) => {
                const label = ACTION_LABELS[log.action] || log.action
                const Icon = ACTION_ICONS[log.action] || Activity
                return (
                  <li
                    key={log.id}
                    className="flex items-start gap-3 p-3 rounded-lg border border-border bg-white hover:border-accent/50 transition"
                  >
                    <div className="size-9 rounded-full bg-accent/15 flex items-center justify-center shrink-0">
                      <Icon className="size-4 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-2 flex-wrap">
                        <span className="font-semibold text-primary text-sm">{log.userName || 'النظام'}</span>
                        <span className="text-xs text-muted-foreground">{timeAgo(log.createdAt)}</span>
                      </div>
                      <p className="text-sm text-foreground/90 mt-0.5">{label}</p>
                      {log.details && (
                        <p className="text-xs text-muted-foreground mt-0.5 break-words">{log.details}</p>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  )
}
