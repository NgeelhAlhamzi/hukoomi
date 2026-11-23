'use client'

import { useAppStore } from '@/store/use-app-store'
import { AuthScreen } from '@/components/auth/auth-screen'
import { Dialog, DialogContent } from '@/components/ui/dialog'

/**
 * When guest citizen tries to access protected actions (start request, my requests,
 * wallet, account...), this dialog opens showing the auth screen.
 */
export function AuthRequiredDialog() {
  const authRequiredReason = useAppStore((s) => s.authRequiredReason)
  const clearAuthRequirement = useAppStore((s) => s.clearAuthRequirement)
  const open = !!authRequiredReason

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) clearAuthRequirement() }}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden border-accent/40">
        <div className="bg-primary text-primary-foreground px-5 py-3 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-base">سجل دخول عشان تكمل طلبك</h2>
            <p className="text-xs text-accent mt-0.5">{authRequiredReason}</p>
          </div>
        </div>
        <div className="max-h-[80vh] overflow-y-auto scroll-area">
          <AuthScreen embedded />
        </div>
      </DialogContent>
    </Dialog>
  )
}
