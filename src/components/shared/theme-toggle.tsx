'use client'

import { useAppStore } from '@/store/use-app-store'
import { Moon, Sun } from 'lucide-react'
import { useCallback } from 'react'

export function ThemeToggle() {
  const theme = useAppStore((s) => s.theme)
  const toggleTheme = useAppStore((s) => s.toggleTheme)
  const setTheme = useAppStore((s) => s.setTheme)
  const user = useAppStore((s) => s.user)

  const handleToggle = useCallback(async () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark'
    toggleTheme()
    // Save to DB if logged in
    if (user) {
      try {
        await fetch('/api/auth/theme', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ theme: newTheme }),
        })
      } catch {
        // silent - theme still toggled locally
      }
    }
  }, [theme, toggleTheme, user])

  return (
    <button
      onClick={handleToggle}
      className="size-9 flex items-center justify-center rounded-lg transition-colors hover:bg-accent/10"
      aria-label={theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}
      title={theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'}
    >
      {theme === 'dark' ? (
        <Sun className="size-5 text-accent" />
      ) : (
        <Moon className="size-5 text-primary" />
      )}
    </button>
  )
}
