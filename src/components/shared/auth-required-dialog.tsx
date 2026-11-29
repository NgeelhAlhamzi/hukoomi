'use client'

import { useEffect } from 'react'
import { useAppStore } from '@/store/use-app-store'

/**
 * When a guest citizen tries to access protected actions (start request, my requests,
 * wallet, account...), this component redirects them to /login.
 * No modal/dialog — just a redirect.
 */
export function AuthRequiredDialog() {
  const authRequiredReason = useAppStore((s) => s.authRequiredReason)
  const clearAuthRequirement = useAppStore((s) => s.clearAuthRequirement)

  useEffect(() => {
    if (authRequiredReason) {
      // Redirect to /login — the server will handle the session check.
      // After login, the user will be redirected back by the ?next= param.
      clearAuthRequirement()
      window.location.href = '/login'
    }
  }, [authRequiredReason, clearAuthRequirement])

  return null
}
