'use client'

import { useEffect } from 'react'
import { useAppStore } from '@/store/use-app-store'
import { SplashScreen } from '@/components/shared/splash-screen'
import { CitizenApp } from '@/components/citizen/citizen-app'
import { AuthRequiredDialog } from '@/components/shared/auth-required-dialog'

/**
 * GuestApp — what guests see on `/`.
 *
 * Shows the splash screen briefly, then the full CitizenApp in guest mode
 * (browsing services, city selection, service details, about us, etc.)
 * plus the AuthRequiredDialog that pops up when the guest tries to do
 * something that requires login (e.g. "ابدأ الطلب الآن").
 *
 * The session lives in an httpOnly cookie set by /api/auth/login.
 * No localStorage, no onLogin prop.
 */
export function GuestApp() {
  const splashDone = useAppStore((s) => s.splashDone)

  // Fallback: ensure splash eventually disappears even if the SplashScreen
  // component fails to call setSplashDone for any reason.
  useEffect(() => {
    if (splashDone) return
    const t = setTimeout(() => useAppStore.getState().setSplashDone(true), 1600)
    return () => clearTimeout(t)
  }, [splashDone])

  // Log guest visit (for admin visitor stats)
  useEffect(() => {
    fetch('/api/guest/visit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page: '/', city: 'المكلا' }),
    }).catch(() => { /* ignore */ })
  }, [])

  if (!splashDone) {
    return <SplashScreen />
  }

  return (
    <>
      <CitizenApp user={null} />
      <AuthRequiredDialog />
    </>
  )
}
