'use client'

import { useEffect, useState } from 'react'
import { AuthScreen } from '@/components/auth/auth-screen'
import { CitizenApp } from '@/components/citizen/citizen-app'
import { AdminApp } from '@/components/admin/admin-app'
import { AuthRequiredDialog } from '@/components/shared/auth-required-dialog'
import { SplashScreen } from '@/components/shared/splash-screen'
import { Loader2 } from 'lucide-react'

type AppUser = {
  id: string
  name: string
  phone: string
  role: string
  city: string
}

function getInitialUser(): AppUser | null {
  if (typeof window === 'undefined') return null
  try {
    const stored = localStorage.getItem('hukoomi_user')
    return stored ? JSON.parse(stored) : null
  } catch {
    return null
  }
}

export default function Home() {
  const [user, setUser] = useState<AppUser | null>(getInitialUser)
  const [splashDone, setSplashDone] = useState(false)

  useEffect(() => {
    const t = setTimeout(() => setSplashDone(true), 1500)
    return () => clearTimeout(t)
  }, [])

  function handleSetUser(u: AppUser | null) {
    if (u) {
      try { localStorage.setItem('hukoomi_user', JSON.stringify(u)) } catch { /* ignore */ }
    } else {
      try { localStorage.removeItem('hukoomi_user') } catch { /* ignore */ }
    }
    setUser(u)
  }

  if (!splashDone) {
    return <SplashScreen />
  }

  const isAdmin = user && (user.role === 'super_admin' || user.role === 'admin' || user.role.startsWith('admin'))
  const isEmployee = user && ['passport', 'idcard', 'traffic', 'business'].includes(user.role)

  if (user && (isAdmin || isEmployee)) {
    return <AdminApp user={user} onLogout={() => handleSetUser(null)} />
  }

  if (user) {
    return (
      <>
        <CitizenApp user={user} onLogin={handleSetUser} onLogout={() => handleSetUser(null)} />
        <AuthRequiredDialog />
      </>
    )
  }

  // Guest - show citizen app for browsing + auth screen
  return (
    <>
      <CitizenApp user={null} onLogin={handleSetUser} onLogout={() => handleSetUser(null)} />
      <AuthRequiredDialog />
    </>
  )
}
