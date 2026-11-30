'use client'

import { useAppStore, type CitizenView } from '@/store/use-app-store'
import { cn } from '@/lib/utils'
import { Home, FileText, Wallet, User } from 'lucide-react'
import { Star } from 'lucide-react'

type NavItem = {
  view: CitizenView
  label: string
  icon: typeof Home
  requiresAuth: boolean
}

const LEFT_ITEMS: NavItem[] = [
  { view: 'home', label: 'الرئيسية', icon: Home, requiresAuth: false },
  { view: 'requests', label: 'طلباتي', icon: FileText, requiresAuth: true },
]

const RIGHT_ITEMS: NavItem[] = [
  { view: 'wallet', label: 'محفظتي', icon: Wallet, requiresAuth: true },
  { view: 'profile', label: 'حسابي', icon: User, requiresAuth: true },
]

export function BottomNav() {
  const citizenView = useAppStore((s) => s.citizenView)
  const setCitizenView = useAppStore((s) => s.setCitizenView)
  const user = useAppStore((s) => s.user)
  const requireAuth = useAppStore((s) => s.requireAuth)

  function handleClick(item: NavItem) {
    if (item.requiresAuth && !user) {
      requireAuth('سجل دخول عشان تكمل طلبك')
      return
    }
    setCitizenView(item.view)
  }

  function isActive(view: CitizenView) {
    // Also treat sub-views as active for their parent tab
    if (view === 'requests') return ['requests', 'tracking', 'service-form', 'service-detail', 'payment'].includes(citizenView)
    if (view === 'wallet') return citizenView === 'wallet'
    if (view === 'home') return ['home', 'about', 'office'].includes(citizenView)
    if (view === 'profile') return ['profile', 'complaints', 'notifications'].includes(citizenView)
    return citizenView === view
  }

  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-border shadow-[0_-2px_10px_rgba(0,0,0,0.06)] pb-[env(safe-area-inset-bottom)]"
      aria-label="التنقل الرئيسي"
    >
      <div className="mx-auto max-w-5xl grid grid-cols-5 items-end">
        {/* Left items: الرئيسية + طلباتي */}
        {LEFT_ITEMS.map((item) => {
          const active = isActive(item.view)
          return (
            <button
              key={item.view}
              type="button"
              onClick={() => handleClick(item)}
              aria-current={active ? 'page' : undefined}
              className="flex flex-col items-center justify-center gap-1 py-2 min-h-[56px] transition-colors"
            >
              <item.icon className={cn('size-5', active ? 'text-primary' : 'text-[#999999]')} />
              <span className={cn('text-[10px] font-semibold leading-none', active ? 'text-primary' : 'text-[#999999]')}>
                {item.label}
              </span>
            </button>
          )
        })}

        {/* Center: حكومي - elevated circle */}
        <button
          type="button"
          onClick={() => setCitizenView('assistant')}
          aria-current={citizenView === 'assistant' ? 'page' : undefined}
          className="flex flex-col items-center justify-end -mt-5"
        >
          <div className={cn(
            'size-14 rounded-full flex items-center justify-center shadow-lg ring-2 transition-all',
            citizenView === 'assistant'
              ? 'bg-primary ring-accent scale-105'
              : 'bg-primary ring-accent/30'
          )}>
            <Star className="size-6 text-accent" fill="currentColor" />
          </div>
          <span className={cn(
            'text-[9px] sm:text-[10px] font-semibold leading-none mt-1 whitespace-nowrap',
            citizenView === 'assistant' ? 'text-primary' : 'text-[#999999]'
          )}>
            حكومي
          </span>
        </button>

        {/* Right items: محفظتي + حسابي */}
        {RIGHT_ITEMS.map((item) => {
          const active = isActive(item.view)
          return (
            <button
              key={item.view}
              type="button"
              onClick={() => handleClick(item)}
              aria-current={active ? 'page' : undefined}
              className="flex flex-col items-center justify-center gap-1 py-2 min-h-[56px] transition-colors"
            >
              <item.icon className={cn('size-5', active ? 'text-primary' : 'text-[#999999]')} />
              <span className={cn('text-[10px] font-semibold leading-none', active ? 'text-primary' : 'text-[#999999]')}>
                {item.label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
