'use client'

import { useEffect } from 'react'
import { useAppStore } from '@/store/use-app-store'
import { CitizenApp } from '@/components/citizen/citizen-app'
import { AuthRequiredDialog } from '@/components/shared/auth-required-dialog'
import type { SafeUserDTO } from '@/lib/types'

type Props = {
  user: SafeUserDTO
}

/**
 * Client shell that hydrates the Zustand store with the user data
 * fetched server-side from the httpOnly session cookie, then renders CitizenApp.
 *
 * No localStorage, no onLogin prop — the session lives entirely in the cookie.
 */
export function CitizenShell({ user }: Props) {
  const storeUser = useAppStore((s) => s.user)
  const setUser = useAppStore((s) => s.setUser)

  useEffect(() => {
    if (!storeUser || storeUser.id !== user.id) {
      setUser(user)
    }
  }, [user, storeUser, setUser])

  return (
    <>
      <CitizenApp user={user} />
      <AuthRequiredDialog />
    </>
  )
}
