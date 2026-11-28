'use client'

import { useEffect } from 'react'
import { useAppStore } from '@/store/use-app-store'
import { SplashScreen } from '@/components/shared/splash-screen'
import { AuthScreen } from '@/components/auth/auth-screen'

/**
 * Client gate for the `/` route.
 * Shows the splash screen briefly on first load, then the AuthScreen.
 * Once the user logs in, AuthScreen calls /api/auth/login (which sets the
 * httpOnly session cookie) and then `window.location.href = roleToDashboardUrl(role)`,
 * which triggers a full reload — the server reads the cookie and redirects.
 *
 * No localStorage, no onLogin prop.
 */
export function LoginGate() {
  const splashDone = useAppStore((s) => s.splashDone)

  // Fallback: ensure splash eventually disappears even if the SplashScreen
  // component fails to call setSplashDone for any reason.
  useEffect(() => {
    if (splashDone) return
    const t = setTimeout(() => useAppStore.getState().setSplashDone(true), 1600)
    return () => clearTimeout(t)
  }, [splashDone])

  if (!splashDone) {
    return <SplashScreen />
  }

  return <AuthScreen />
}
