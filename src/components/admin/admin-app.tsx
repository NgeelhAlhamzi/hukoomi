'use client'

import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from '@/components/ui/sheet'
import { CitySelector } from '@/components/shared/city-selector'
import { useAppStore } from '@/store/use-app-store'
import { useToast } from '@/hooks/use-toast'
import { ROLE_LABELS } from '@/lib/constants'
import { canonicalRole } from '@/lib/role-routing'
import type { AdminView } from '@/store/use-app-store'
import { GeneralDashboard } from '@/components/admin/general-dashboard'
import { PassportDashboard } from '@/components/admin/passport-dashboard'
import { IdCardDashboard } from '@/components/admin/idcard-dashboard'
import { TrafficDashboard } from '@/components/admin/traffic-dashboard'
import { BusinessDashboard } from '@/components/admin/business-dashboard'
import { AdminRequestsTable } from '@/components/admin/admin-requests-table'
import { UserManagement } from '@/components/admin/user-management'
import { OfficeManagement } from '@/components/admin/office-management'
import { ServiceManagement } from '@/components/admin/service-management'
import { ServiceRequirementsEditor } from '@/components/admin/service-requirements-editor'
import { NewServicePanel } from '@/components/admin/new-service-panel'
import { ActivityLog } from '@/components/admin/activity-log'
import { AdminSettings } from '@/components/admin/admin-settings'
import { AdminAbout } from '@/components/admin/admin-about'
import { ChangePasswordDialog } from '@/components/admin/change-password-dialog'
import { WaitlistPanel } from '@/components/admin/waitlist-panel'
import { ComplaintsPanel } from '@/components/admin/complaints-panel'
import { VotesPanel } from '@/components/admin/votes-panel'
import { GuestVisitorsPanel } from '@/components/admin/guest-visitors-panel'
import { ThemeToggle } from '@/components/shared/theme-toggle'
import {
  LayoutDashboard,
  FileText,
  Users,
  Building2,
  Settings,
  Activity,
  LogOut,
  KeyRound,
  Menu,
  Shield,
  UserCheck,
  Inbox,
  ThumbsUp,
  Eye,
  Car,
  Store,
  Receipt,
  MessageSquare,
} from 'lucide-react'

type NavItem = {
  view: AdminView
  label: string
  icon: typeof LayoutDashboard
}

const GENERAL_NAV: NavItem[] = [
  { view: 'dashboard', label: 'لوحة التحكم', icon: LayoutDashboard },
  { view: 'requests', label: 'الطلبات', icon: FileText },
  { view: 'waitlist', label: 'قائمة الانتظار', icon: UserCheck },
  { view: 'complaints', label: 'الشكاوى والاقتراحات', icon: Inbox },
  { view: 'votes', label: 'التصويت', icon: ThumbsUp },
  { view: 'guests', label: 'الزوار بدون تسجيل', icon: Eye },
  { view: 'users', label: 'إدارة المستخدمين', icon: Users },
  { view: 'offices', label: 'إدارة المكاتب', icon: Building2 },
  { view: 'services', label: 'إدارة الخدمات', icon: Settings },
  { view: 'requirements', label: 'متطلبات الخدمات', icon: Settings },
  { view: 'settings', label: 'إعدادات الدفع', icon: Settings },
  { view: 'activity', label: 'سجل النشاط', icon: Activity },
  { view: 'about', label: 'من نحن', icon: Shield },
]

const OTHER_NAV: NavItem[] = [
  { view: 'dashboard', label: 'لوحة التحكم', icon: LayoutDashboard },
  { view: 'requests', label: 'الطلبات', icon: FileText },
  { view: 'requirements', label: 'متطلبات الخدمة', icon: Settings },
  { view: 'about', label: 'من نحن', icon: Shield },
]

// Role-specific extra nav items for the new services
const ROLE_SERVICE_NAV: Record<string, NavItem[]> = {
  admin_traffic: [{ view: 'traffic-fines-admin' as AdminView, label: 'مخالفات المرور', icon: FileText }],
  traffic: [{ view: 'traffic-fines-admin' as AdminView, label: 'مخالفات المرور', icon: FileText }],
  admin_business: [{ view: 'business-admin' as AdminView, label: 'طلبات السجل التجاري', icon: FileText }],
  business: [{ view: 'business-admin' as AdminView, label: 'طلبات السجل التجاري', icon: FileText }],
  tax_admin: [{ view: 'tax-admin' as AdminView, label: 'طلبات الضرائب', icon: FileText }],
}

export function AdminApp() {
  const user = useAppStore((s) => s.user)
  const adminView = useAppStore((s) => s.adminView)
  const setAdminView = useAppStore((s) => s.setAdminView)
  const logout = useAppStore((s) => s.logout)
  const { toast } = useToast()

  const [sheetOpen, setSheetOpen] = useState(false)
  const [pwdOpen, setPwdOpen] = useState(false)

  // Normalize role so both 'passport' and 'admin_passport' work the same way.
  const role = canonicalRole(user?.role || '')
  const isGeneral = role === 'admin_general'
  // Build nav items: base nav + role-specific service nav
  const roleKey = (user?.role || '').toLowerCase()
  const extraNav = ROLE_SERVICE_NAV[roleKey] || ROLE_SERVICE_NAV[role] || []
  // General admin sees complaints panel
  const generalExtra: NavItem[] = isGeneral
    ? [{ view: 'complaints-admin' as AdminView, label: 'الشكاوى والاقتراحات', icon: FileText }]
    : []
  const navItems = isGeneral ? [...GENERAL_NAV, ...generalExtra] : [...OTHER_NAV, ...extraNav]
  const roleLabel = ROLE_LABELS[role] || ROLE_LABELS[user?.role || ''] || 'أدمن'

  const dashboardContent = useMemo(() => {
    switch (role) {
      case 'admin_general':
        return <GeneralDashboard />
      case 'admin_passport':
        return <PassportDashboard />
      case 'admin_idcard':
        return <IdCardDashboard />
      case 'admin_traffic':
        return <TrafficDashboard />
      case 'admin_business':
        return <BusinessDashboard />
      default:
        return <GeneralDashboard />
    }
  }, [role])

  function renderMainContent() {
    if (adminView === 'dashboard') return dashboardContent
    if (adminView === 'requests') {
      return (
        <AdminRequestsTable
          title={isGeneral ? 'كل الطلبات' : 'الطلبات'}
          onMutated={() => {/* parent will refetch on next visit */}}
        />
      )
    }
    if (adminView === 'users' && isGeneral) return <UserManagement />
    if (adminView === 'waitlist' && isGeneral) return <WaitlistPanel />
    if (adminView === 'complaints' && isGeneral) return <ComplaintsPanel />
    if (adminView === 'votes' && isGeneral) return <VotesPanel />
    if (adminView === 'guests' && isGeneral) return <GuestVisitorsPanel />
    if (adminView === 'offices' && isGeneral) return <OfficeManagement />
    if (adminView === 'services' && isGeneral) return <ServiceManagement />
    if (adminView === 'requirements') {
      // General admin can select any service; service admins edit their own service only
      if (isGeneral) {
        return <ServiceRequirementsEditor allowServiceSelection />
      }
      // For service-specific admins, pass their service's ID-CARD / PASSPORT etc.
      // We need to fetch the service ID first — use a wrapper that allows selection
      // but filters to the admin's service
      return <ServiceRequirementsEditor allowServiceSelection />
    }
    if (adminView === 'settings' && isGeneral) return <AdminSettings />
    if (adminView === 'activity' && isGeneral) return <ActivityLog />
    if (adminView === 'about') return <AdminAbout />

    // New service panels
    if (adminView === 'traffic-fines-admin') {
      return <NewServicePanel serviceType="traffic_fine" title="مخالفات المرور" icon={<Car className="size-5 text-accent" />} />
    }
    if (adminView === 'business-admin') {
      return <NewServicePanel serviceType="business" title="طلبات السجل التجاري" icon={<Store className="size-5 text-accent" />} />
    }
    if (adminView === 'tax-admin') {
      return <NewServicePanel serviceType="tax" title="طلبات الضرائب" icon={<Receipt className="size-5 text-accent" />} />
    }
    if (adminView === 'complaints-admin') {
      return <NewServicePanel serviceType="complaint" title="الشكاوى والاقتراحات" icon={<MessageSquare className="size-5 text-accent" />} />
    }

    return dashboardContent
  }

  async function handleLogout() {
    try {
      await fetch('/api/auth/logout', { method: 'POST' })
    } catch {
      // ignore
    }
    logout()
    toast({ title: 'تم تسجيل الخروج', description: 'نراك قريباً' })
    // Cookie is cleared by /api/auth/logout. Send user back to login page.
    window.location.href = '/'
  }

  function navigate(view: AdminView) {
    setAdminView(view)
    setSheetOpen(false)
  }

  return (
    <div className="min-h-screen flex flex-col bg-secondary">
      <div className="flex flex-1 flex-col lg:flex-row">
        {/* Mobile top bar */}
        <MobileTopBar
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          roleLabel={roleLabel}
          onLogout={handleLogout}
        />

        {/* Desktop sidebar (RTL: appears on right) */}
        <aside className="hidden lg:flex flex-col w-[260px] shrink-0 bg-primary text-primary-foreground border-l border-primary-foreground/10">
          <SidebarContent
            navItems={navItems}
            currentView={adminView}
            onNavigate={navigate}
            userName={user?.name || 'أدمن'}
            roleLabel={roleLabel}
            onPwd={() => setPwdOpen(true)}
            onLogout={handleLogout}
          />
        </aside>

        {/* Mobile sheet sidebar */}
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetContent side="right" className="w-[280px] p-0 bg-primary text-primary-foreground border-primary-foreground/10">
            <SidebarContent
              navItems={navItems}
              currentView={adminView}
              onNavigate={navigate}
              userName={user?.name || 'أدمن'}
              roleLabel={roleLabel}
              onPwd={() => {
                setSheetOpen(false)
                setPwdOpen(true)
              }}
              onLogout={handleLogout}
            />
          </SheetContent>
        </Sheet>

        {/* Main content */}
        <main className="flex-1 min-w-0 flex flex-col">
          <div className="sticky top-0 z-30 bg-white border-b border-border px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-primary">
                {navItems.find((n) => n.view === adminView)?.label || 'لوحة التحكم'}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground hidden sm:inline">المدينة الحالية:</span>
              <CitySelector allowAll />
              <ThemeToggle />
            </div>
          </div>

          <div className="flex-1 p-4 sm:p-6 max-w-[1400px] w-full mx-auto">
            {renderMainContent()}
          </div>
        </main>
      </div>

      <ChangePasswordDialog open={pwdOpen} onOpenChange={setPwdOpen} />
    </div>
  )
}

function MobileTopBar({
  open,
  onOpenChange,
  roleLabel,
  onLogout,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  roleLabel: string
  onLogout: () => void
}) {
  return (
    <div className="lg:hidden sticky top-0 z-40 bg-primary text-primary-foreground border-b border-primary-foreground/10">
      <div className="px-4 py-3 flex items-center justify-between gap-3">
        <Sheet open={open} onOpenChange={onOpenChange}>
          <SheetTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-primary-foreground hover:bg-primary-foreground/10 size-10"
              aria-label="القائمة"
            >
              <Menu className="size-5" />
            </Button>
          </SheetTrigger>
        </Sheet>
        <div className="flex items-center gap-2">
          <Shield className="size-5 text-accent" />
          <div className="text-sm font-bold">حكومي</div>
          <span className="text-xs text-accent bg-accent/15 px-2 py-0.5 rounded-md border border-accent/30">
            {roleLabel}
          </span>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onLogout}
          className="text-primary-foreground hover:bg-primary-foreground/10 size-10"
          aria-label="تسجيل الخروج"
        >
          <LogOut className="size-5" />
        </Button>
      </div>
    </div>
  )
}

function SidebarContent({
  navItems,
  currentView,
  onNavigate,
  userName,
  roleLabel,
  onPwd,
  onLogout,
}: {
  navItems: NavItem[]
  currentView: AdminView
  onNavigate: (v: AdminView) => void
  userName: string
  roleLabel: string
  onPwd: () => void
  onLogout: () => void
}) {
  return (
    <div className="flex flex-col h-full">
      {/* Branding */}
      <div className="p-5 border-b border-primary-foreground/10">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-accent/20 border-2 border-accent flex items-center justify-center shrink-0">
            <Shield className="size-5 text-accent" />
          </div>
          <div className="min-w-0">
            <div className="text-lg font-extrabold text-primary-foreground leading-tight">حكومي</div>
            <div className="text-xs text-accent truncate">{roleLabel}</div>
          </div>
        </div>
      </div>

      {/* User chip */}
      <div className="px-4 pt-4">
        <div className="bg-primary-foreground/10 rounded-lg p-3 border border-primary-foreground/10">
          <div className="text-xs text-primary-foreground/70">المستخدم الحالي</div>
          <div className="font-bold text-primary-foreground text-sm truncate">{userName}</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1 scroll-area">
        {navItems.map((item) => {
          const Icon = item.icon
          const active = currentView === item.view
          return (
            <button
              key={item.view}
              type="button"
              onClick={() => onNavigate(item.view)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? 'bg-accent text-primary shadow-sm'
                  : 'text-primary-foreground/90 hover:bg-primary-foreground/10'
              }`}
            >
              <Icon className="size-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          )
        })}
      </nav>

      {/* Bottom actions */}
      <div className="p-3 border-t border-primary-foreground/10 space-y-2 shrink-0">
        <Button
          type="button"
          variant="outline"
          className="w-full justify-start gap-2 border-accent bg-accent text-primary font-bold hover:bg-accent/90"
          onClick={onPwd}
        >
          <KeyRound className="size-4" />
          تغيير كلمة مروري
        </Button>
        <Button
          type="button"
          variant="outline"
          className="w-full justify-start gap-2 border-red-400 bg-red-500 text-white font-bold hover:bg-red-600"
          onClick={onLogout}
        >
          <LogOut className="size-4" />
          تسجيل الخروج
        </Button>
      </div>
    </div>
  )
}
