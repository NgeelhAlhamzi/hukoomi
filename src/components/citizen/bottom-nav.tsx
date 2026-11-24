'use client'

import { useAppStore, type CitizenView } from '@/store/use-app-store'
import { cn } from '@/lib/utils'
import { Home, FileText, Wallet, User, MessageSquareWarning } from 'lucide-react'

type NavItem = {
  view: CitizenView
  label: string
  icon: typeof Home | 'hukoomi'
  requiresAuth: boolean
}

const ITEMS: NavItem[] = [
  { view: 'home', label: 'الرئيسية', icon: Home, requiresAuth: false },
  { view: 'requests', label: 'طلباتي', icon: FileText, requiresAuth: true },
  { view: 'assistant', label: 'حكومي', icon: 'hukoomi', requiresAuth: false },
  { view: 'wallet', label: 'محفظتي', icon: Wallet, requiresAuth: true },
  { view: 'profile', label: 'حسابي', icon: User, requiresAuth: true },
  { view: 'complaints', label: 'شكاوي', icon: MessageSquareWarning, requiresAuth: true },
]

export function BottomNav() {
  const citizenView = useAppStore((s) => s.citizenView)
  const setCitizenView = useAppStore((s) => s.setCitizenView)
  const user = useAppStore((s) => s.user)
  const requireAuth = useAppStore((s) => s.requireAuth)

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-border shadow-[0_-2px_10px_rgba(0,0,0,0.04)] pb-[env(safe-area-inset-bottom)]"
      aria-label="التنقل الرئيسي"
    >
      <div className="mx-auto max-w-5xl grid grid-cols-6">
        {ITEMS.map((item) => {
          const active = citizenView === item.view
          const Icon = item.icon
          return (
            <button
              key={item.view}
              type="button"
              onClick={() => {
                if (item.requiresAuth && !user) {
                  requireAuth('سجل دخول عشان تكمل طلبك')
                  return
                }
                setCitizenView(item.view)
              }}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex flex-col items-center justify-center gap-1 py-2 min-h-[56px] transition-colors',
                active ? 'text-accent' : 'text-muted-foreground hover:text-primary',
              )}
            >
              <span
                className={cn(
                  'flex items-center justify-center size-8 rounded-full transition-all',
                  active && item.icon !== 'hukoomi' ? 'bg-accent/15' : 'bg-transparent',
                )}
              >
                {item.icon === 'hukoomi' ? (
                  <span
                    className={cn(
                      'flex items-center justify-center size-7 rounded-full text-sm font-extrabold transition-all',
                      active
                        ? 'bg-primary text-accent ring-2 ring-accent'
                        : 'bg-primary/80 text-accent/80',
                    )}
                    style={{ fontFamily: 'var(--font-amiri), serif' }}
                  >
                    ح
                  </span>
                ) : (
                  // @ts-expect-error - Icon is a lucide component when not 'hukoomi'
                  <Icon className="size-5" />
                )}
              </span>
              <span
                className={cn(
                  'text-[10px] font-semibold leading-none',
                  active ? 'text-accent' : 'text-muted-foreground',
                )}
              >
                {item.label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
