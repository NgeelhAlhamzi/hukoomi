'use client'

import { useEffect } from 'react'
import { useAppStore } from '@/store/use-app-store'
import { AuthScreen } from '@/components/auth/auth-screen'
import { CitizenApp } from '@/components/citizen/citizen-app'
import { AdminApp } from '@/components/admin/admin-app'
import { AuthRequiredDialog } from '@/components/shared/auth-required-dialog'
import { SplashScreen } from '@/components/shared/splash-screen'
import { PendingApprovalScreen } from '@/components/citizen/pending-approval-screen'
import { ThemeProvider } from '@/components/shared/theme-provider'
import { Loader2 } from 'lucide-react'

export default function Home() {
  const user = useAppStore((s) => s.user)
  const loading = useAppStore((s) => s.loading)
  const setUser = useAppStore((s) => s.setUser)
  const setLoading = useAppStore((s) => s.setLoading)
  const splashDone = useAppStore((s) => s.splashDone)
  const pendingApproval = useAppStore((s) => s.pendingApproval)
  const setPendingApproval = useAppStore((s) => s.setPendingApproval)
  const setRejected = useAppStore((s) => s.setRejected)

  useEffect(() => {
    let active = true
    async function loadMe() {
      try {
        const res = await fetch('/api/auth/me', { cache: 'no-store' })
        const data = await res.json()
        if (!active) return
        if (data.pendingApproval) {
          setPendingApproval(true)
          return
        }
        if (data.rejected) {
          setRejected(true)
          return
        }
        setUser(data.user || null)
      } catch {
        if (active) setUser(null)
      } finally {
        if (active) setLoading(false)
      }
    }
    loadMe()
    return () => { active = false }
  }, [setUser, setLoading, setPendingApproval, setRejected])

  // Splash screen shown on first app open (1.5s timer handled inside SplashScreen)
  if (!splashDone) {
    return (
      <ThemeProvider>
        <SplashScreen />
      </ThemeProvider>
    )
  }

  if (loading) {
    return (
      <ThemeProvider>
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-primary to-[#07261c]">
          <div className="text-center space-y-4">
            <div className="inline-flex items-center justify-center size-20 rounded-2xl bg-accent/20 border-2 border-accent">
              <Loader2 className="size-10 text-accent animate-spin" />
            </div>
            <p className="text-white font-semibold">جاري التحميل...</p>
          </div>
        </div>
      </ThemeProvider>
    )
  }

  // Pending approval: show waiting screen instead of citizen/admin apps
  if (pendingApproval) {
    return (
      <ThemeProvider>
        <PendingApprovalScreen />
      </ThemeProvider>
    )
  }

  // Logged-in admin -> admin app
  if (user && user.role.startsWith('admin_')) {
    return (
      <ThemeProvider>
        <AdminApp />
      </ThemeProvider>
    )
  }

  // Logged-in citizen OR guest citizen -> citizen app
  return (
    <ThemeProvider>
      <CitizenApp />
      <AuthRequiredDialog />
    </ThemeProvider>
  )
}
