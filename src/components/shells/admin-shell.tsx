'use client'

import { useEffect } from 'react'
import { useAppStore } from '@/store/use-app-store'
import { AdminApp } from '@/components/admin/admin-app'
import type { SafeUserDTO } from '@/lib/types'

type Props = {
  user: SafeUserDTO
}

/**
 * Client shell that hydrates the Zustand store with the user data
 * fetched server-side from the httpOnly session cookie, then renders AdminApp.
 *
 * No localStorage, no onLogin prop — the session lives entirely in the cookie.
 */
export function AdminShell({ user }: Props) {
  const storeUser = useAppStore((s) => s.user)
  const setUser = useAppStore((s) => s.setUser)

  useEffect(() => {
    // Hydrate store from server-provided user (only if not already set or different)
    if (!storeUser || storeUser.id !== user.id) {
      setUser(user)
    }
  }, [user, storeUser, setUser])

  return <AdminApp />
}
