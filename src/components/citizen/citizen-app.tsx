'use client'

import { useAppStore } from '@/store/use-app-store'
import { TopBar } from '@/components/citizen/top-bar'
import { BottomNav } from '@/components/citizen/bottom-nav'
import { CitizenHome } from '@/components/citizen/citizen-home'
import { CitizenRequests } from '@/components/citizen/citizen-requests'
import { CitizenWallet } from '@/components/citizen/citizen-wallet'
import { CitizenProfile } from '@/components/citizen/citizen-profile'
import { CitizenNotifications } from '@/components/citizen/citizen-notifications'
import { ServiceDetail } from '@/components/citizen/service-detail'
import { ServiceForm } from '@/components/citizen/service-form'
import { RequestTracking } from '@/components/citizen/request-tracking'
import { PaymentScreen } from '@/components/citizen/payment-screen'
import { AboutPage } from '@/components/citizen/about-page'
import { ComplaintsPage } from '@/components/citizen/complaints-page'
import { AssistantPage } from '@/components/citizen/assistant-page'

const NAV_VIEWS = ['home', 'requests', 'assistant', 'wallet', 'profile', 'complaints'] as const

export function CitizenApp() {
  const citizenView = useAppStore((s) => s.citizenView)

  const showBottomNav = (NAV_VIEWS as readonly string[]).includes(citizenView)
  const isAssistant = citizenView === 'assistant'

  return (
    <div className="min-h-screen flex flex-col bg-secondary">
      {!isAssistant && <TopBar />}
      <main className={isAssistant ? 'flex-1 overflow-hidden' : 'flex-1 overflow-y-auto pb-24'}>
        {citizenView === 'home' && <CitizenHome />}
        {citizenView === 'requests' && <CitizenRequests />}
        {citizenView === 'assistant' && <AssistantPage />}
        {citizenView === 'wallet' && <CitizenWallet />}
        {citizenView === 'profile' && <CitizenProfile />}
        {citizenView === 'service-detail' && <ServiceDetail />}
        {citizenView === 'service-form' && <ServiceForm />}
        {citizenView === 'tracking' && <RequestTracking />}
        {citizenView === 'payment' && <PaymentScreen />}
        {citizenView === 'notifications' && <CitizenNotifications />}
        {citizenView === 'about' && <AboutPage />}
        {citizenView === 'complaints' && <ComplaintsPage />}
        {citizenView === 'office' && <CitizenHome />}
      </main>
      {showBottomNav && <BottomNav />}
    </div>
  )
}
