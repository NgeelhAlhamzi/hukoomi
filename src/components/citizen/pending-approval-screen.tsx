'use client'

import { useState } from 'react'
import { useAppStore } from '@/store/use-app-store'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Hourglass, LogOut, Loader2 } from 'lucide-react'

/**
 * Pending approval screen.
 * Shown when a logged-in citizen's account is in `pending_approval` status.
 * Green gradient background + centered card with an hourglass icon in gold.
 * "تسجيل الخروج" button triggers the logout flow.
 */
export function PendingApprovalScreen() {
  const logout = useAppStore((s) => s.logout)
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)

  async function handleLogout() {
    setBusy(true)
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
    } catch {
      // ignore network errors - we still clear local state
    } finally {
      logout()
      setBusy(false)
      toast({ title: 'تم تسجيل الخروج', description: 'نراك قريباً' })
    }
  }

  return (
    <div
      dir="rtl"
      className="min-h-screen w-full overflow-x-hidden flex items-center justify-center px-4 py-10
                 bg-gradient-to-b from-primary to-[#07261c]"
    >
      <Card
        className="w-full max-w-md rounded-2xl border-accent/30 shadow-2xl bg-card text-card-foreground"
      >
        <CardContent className="p-8 text-center space-y-6">
          {/* Icon */}
          <div className="mx-auto inline-flex items-center justify-center size-20 rounded-2xl bg-accent/15 border-2 border-accent">
            <Hourglass className="size-10 text-accent" />
          </div>

          {/* Title + subtitle */}
          <div className="space-y-2">
            <h1 className="text-2xl font-extrabold text-primary">
              حسابك في قائمة الانتظار
            </h1>
            <p className="text-sm font-semibold text-accent">
              بانتظار موافقة الأدمن العام
            </p>
          </div>

          {/* Message */}
          <p className="text-sm text-muted-foreground leading-relaxed">
            سيتم مراجعة حسابك قريباً، وسنشعرك فور الموافقة. شكراً لصبرك.
          </p>

          {/* Logout button */}
          <Button
            type="button"
            onClick={handleLogout}
            disabled={busy}
            className="w-full h-12 text-base"
            size="lg"
          >
            {busy ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              <>
                <LogOut className="size-5" />
                تسجيل الخروج
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
