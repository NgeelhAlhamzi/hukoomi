'use client'

import { useAppStore, type CitizenView } from '@/store/use-app-store'
import { cn } from '@/lib/utils'
import { Home, FileText, Wallet, User } from 'lucide-react'

type NavItem = {
  view: CitizenView
  label: string
  icon: typeof Home
}

const ITEMS: NavItem[] = [
  { view: 'home', label: 'الرئيسية', icon: Home },
  { view: 'requests', label: 'طلباتي', icon: FileText },
  { view: 'wallet', label: 'محفظتي', icon: Wallet },
  { view: 'profile', label: 'حسابي', icon: User },
]

export function BottomNav() {
  const citizenView = useAppStore((s) => s.citizenView)
  const setCitizenView = useAppStore((s) => s.setCitizenView)

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-border shadow-[0_-2px_10px_rgba(0,0,0,0.04)] pb-[env(safe-area-inset-bottom)]"
      aria-label="التنقل الرئيسي"
    >
      <div className="mx-auto max-w-5xl grid grid-cols-4">
        {ITEMS.map((item) => {
          const Icon = item.icon
          const active = citizenView === item.view
          return (
            <button
              key={item.view}
              type="button"
              onClick={() => setCitizenView(item.view)}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex flex-col items-center justify-center gap-1 py-2.5 min-h-[56px] transition-colors',
                active ? 'text-accent' : 'text-muted-foreground hover:text-primary',
              )}
            >
              <span
                className={cn(
                  'flex items-center justify-center size-9 rounded-full transition-all',
                  active ? 'bg-accent/15' : 'bg-transparent',
                )}
              >
                <Icon className="size-5" />
              </span>
              <span
                className={cn(
                  'text-[11px] font-semibold leading-none',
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
