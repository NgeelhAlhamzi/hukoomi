'use client'

import { useState, useCallback } from 'react'

export type AppUser = {
  id: string
  name: string
  phone: string
  role: string
  status: string
  city: string
}

const USER_KEY = 'hukoomi_user'

function getInitialUser(): AppUser | null {
  if (typeof window === 'undefined') return null
  try {
    const stored = localStorage.getItem(USER_KEY)
    return stored ? JSON.parse(stored) : null
  } catch {
    return null
  }
}

export function useAuth() {
  const [user, setUser] = useState<AppUser | null>(getInitialUser)
  const [loading] = useState(false)

  const loginUser = useCallback((userData: AppUser) => {
    try { localStorage.setItem(USER_KEY, JSON.stringify(userData)) } catch { /* ignore */ }
    setUser(userData)
  }, [])

  const logoutUser = useCallback(() => {
    try { localStorage.removeItem(USER_KEY) } catch { /* ignore */ }
    setUser(null)
  }, [])

  return { user, loading, loginUser, logoutUser }
}
