'use client'

import { useEffect, useState } from 'react'
import { useAppStore } from '@/store/use-app-store'
import { CitySelector } from '@/components/shared/city-selector'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import { Bell, LogOut, LogIn, User } from 'lucide-react'
import { ThemeToggle } from '@/components/shared/theme-toggle'
import { HukoomiLogo } from '@/components/shared/hukoomi-logo'

function getInitials(name: string): string {
  if (!name) return 'ز'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 1)
  return (parts[0].slice(0, 1) || '') + (parts[1]?.slice(0, 1) || '')
}

export function TopBar() {
  const user = useAppStore((s) => s.user)
  const setCitizenView = useAppStore((s) => s.setCitizenView)
  const requireAuth = useAppStore((s) => s.requireAuth)
  const logout = useAppStore((s) => s.logout)
  const { toast } = useToast()
  const [unread, setUnread] = useState(0)
  const isGuest = !user

  useEffect(() => {
    if (isGuest) return
    let active = true
    const run = async () => {
      try {
        const res = await fetch('/api/citizen/notifications')
        const data = await res.json()
        if (!active) return
        const count = (data.notifications || []).filter((n: { read: boolean }) => !n.read).length
        setUnread(count)
      } catch {
        // silent
      }
    }
    run()
    return () => {
      active = false
    }
  }, [isGuest])

  async function handleLogout() {
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
    } catch {
      // ignore
    }
    logout()
    toast({ title: 'تم تسجيل الخروج', description: 'نراك قريباً' })
  }

  const firstName = user?.name ? user.name.split(/\s+/)[0] : ''

  return (
    <header className="sticky top-0 z-40 bg-primary text-primary-foreground shadow-md">
      <div className="mx-auto max-w-5xl px-4 py-3 flex items-center gap-3">
        <Avatar className="size-10 border-2 border-accent">
          <AvatarFallback className="bg-accent text-primary font-bold">
            {isGuest ? (
              <User className="size-5" />
            ) : (
              getInitials(user?.name || '')
            )}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <p className="text-xs opacity-80 leading-tight">
            {isGuest ? 'مرحباً بك في حكومي' : 'مرحباً بك،'}
          </p>
          <p className="text-sm font-bold leading-tight truncate">
            {isGuest ? 'ابدأ الخدمة' : firstName}
          </p>
        </div>

        <ThemeToggle />

        {!isGuest && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setCitizenView('notifications')}
            className="relative text-primary-foreground hover:bg-primary-foreground/10 size-10"
            aria-label="الإشعارات"
          >
            <Bell className="size-5" />
            {unread > 0 && (
              <span className="absolute -top-0.5 -right-0.5 bg-accent text-primary text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 border-2 border-primary">
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </Button>
        )}

        {isGuest ? (
          <Button
            type="button"
            variant="default"
            onClick={() => requireAuth('سجل دخول عشان تكمل طلبك')}
            className="bg-accent text-primary hover:bg-accent/90 h-10 px-3"
          >
            <LogIn className="size-4" /> دخول
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleLogout}
            className="text-primary-foreground hover:bg-primary-foreground/10 size-10"
            aria-label="تسجيل الخروج"
          >
            <LogOut className="size-5" />
          </Button>
        )}
      </div>

      <div className="mx-auto max-w-5xl px-4 pb-2">
        <div className="flex items-center justify-between gap-2 bg-primary-foreground/10 rounded-lg px-3 py-1.5">
          <span className="text-xs text-primary-foreground/90 font-medium">مدينتك الحالية</span>
          <div className="[&>button]:bg-primary-foreground [&>button]:text-primary [&>button]:border-transparent">
            <CitySelector />
          </div>
        </div>
      </div>
    </header>
  )
}
