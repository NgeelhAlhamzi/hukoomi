'use client'

import { useEffect } from 'react'
import { useAppStore } from '@/store/use-app-store'

/**
 * Applies the 'dark' class to <html> based on the current theme from the store.
 * This makes all CSS variables switch between light/dark automatically.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const theme = useAppStore((s) => s.theme)

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'dark') {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
  }, [theme])

  return <>{children}</>
}
