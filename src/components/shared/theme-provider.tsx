'use client'

import { useEffect } from 'react'

/**
 * No-op provider. Dark mode has been removed.
 * Colors are fixed in :root in globals.css.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Ensure dark class is never present
    document.documentElement.classList.remove('dark')
  }, [])

  return <>{children}</>
}
