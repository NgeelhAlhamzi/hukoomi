'use client'

import { TopBar } from '@/components/citizen/top-bar'
import { BottomNav } from '@/components/citizen/bottom-nav'
import { CitizenHome } from '@/components/citizen/citizen-home'
import { CitizenRequests } from '@/components/citizen/citizen-requests'
import { CitizenWallet } from '@/components/citizen/citizen-wallet'
import { CitizenProfile } from '@/components/citizen/citizen-profile'
import { CitizenNotifications } from '@/components/citizen/citizen-notifications'
import { ServiceDetail } from '@/components/citizen/service-detail'
import { ServiceForm } from '@/components/citizen/service-form'
import { PassportForm } from '@/components/citizen/passport-form'
import { IdCardForm } from '@/components/citizen/idcard-form'
import { LicenseForm } from '@/components/citizen/license-form'
import { InquiryPage } from '@/components/citizen/inquiry-page'
import { TrafficFinesPage } from '@/components/citizen/traffic-fines-page'
import { BusinessForm } from '@/components/citizen/business-form'
import { TaxForm } from '@/components/citizen/tax-form'
import { ComplaintForm } from '@/components/citizen/complaint-form'
import { RequestTracking } from '@/components/citizen/request-tracking'
import { PaymentScreen } from '@/components/citizen/payment-screen'
import { AboutPage } from '@/components/citizen/about-page'
import { ComplaintsPage } from '@/components/citizen/complaints-page'
import { OfficesPage } from '@/components/citizen/offices-page'
import { AssistantPage } from '@/components/citizen/assistant-page'
import { useAppStore, type CitizenView } from '@/store/use-app-store'

type Props = {
  // user is passed from the server-side dashboard page just for initial render.
  // The session itself lives in an httpOnly cookie set by /api/auth/login.
  // No onLogin prop — login is handled via API + window.location.href redirect.
  user: { id: string; name: string; phone: string; role: string; city: string } | null
}

const NAV_VIEWS: CitizenView[] = ['home', 'requests', 'assistant', 'wallet', 'profile']

export function CitizenApp({ user: _user }: Props) {
  const view = useAppStore((s) => s.citizenView)

  const showBottomNav = NAV_VIEWS.includes(view)
  const isAssistant = view === 'assistant'

  return (
    <div className="min-h-screen flex flex-col bg-secondary">
      {!isAssistant && <TopBar />}
      <main className={isAssistant ? 'flex-1 overflow-hidden' : 'flex-1 overflow-y-auto pb-24'}>
        {view === 'home' && <CitizenHome />}
        {view === 'requests' && <CitizenRequests />}
        {view === 'assistant' && <AssistantPage />}
        {view === 'wallet' && <CitizenWallet />}
        {view === 'profile' && <CitizenProfile />}
        {view === 'service-detail' && <ServiceDetail />}
        {view === 'service-form' && <ServiceForm />}
        {view === 'passport-form' && <PassportForm />}
        {view === 'idcard-form' && <IdCardForm />}
        {view === 'license-form' && <LicenseForm />}
        {view === 'inquiry' && <InquiryPage />}
        {view === 'traffic-fines' && <TrafficFinesPage />}
        {view === 'business-form' && <BusinessForm />}
        {view === 'tax-form' && <TaxForm />}
        {view === 'complaint-form' && <ComplaintForm />}
        {view === 'tracking' && <RequestTracking />}
        {view === 'payment' && <PaymentScreen />}
        {view === 'notifications' && <CitizenNotifications />}
        {view === 'about' && <AboutPage />}
        {view === 'complaints' && <ComplaintsPage />}
        {view === 'offices' && <OfficesPage />}
      </main>
      {showBottomNav && <BottomNav />}
    </div>
  )
}
