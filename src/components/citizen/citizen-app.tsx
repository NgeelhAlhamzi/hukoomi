'use client'

import { useState } from 'react'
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

type CitizenView = 'home' | 'requests' | 'assistant' | 'wallet' | 'profile' | 'service-detail' | 'service-form' | 'tracking' | 'payment' | 'notifications' | 'about' | 'complaints'

type Props = {
  user: { id: string; name: string; phone: string; role: string; city: string } | null
  onLogin: (u: { id: string; name: string; phone: string; role: string; city: string }) => void
  onLogout: () => void
}

const NAV_VIEWS: CitizenView[] = ['home', 'requests', 'assistant', 'wallet', 'profile']

export function CitizenApp({ user, onLogin, onLogout }: Props) {
  const [view, setView] = useState<CitizenView>('home')
  const [selectedServiceCode, setSelectedServiceCode] = useState<string | null>(null)
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null)

  const showBottomNav = NAV_VIEWS.includes(view)
  const isAssistant = view === 'assistant'

  function selectService(code: string) {
    setSelectedServiceCode(code)
    setView('service-detail')
  }

  function selectRequest(id: string) {
    setSelectedRequestId(id)
    setView('tracking')
  }

  return (
    <div className="min-h-screen flex flex-col bg-secondary">
      {!isAssistant && <TopBar user={user} onLogout={onLogout} onLogin={onLogin} setView={setView} />}
      <main className={isAssistant ? 'flex-1 overflow-hidden' : 'flex-1 overflow-y-auto pb-24'}>
        {view === 'home' && <CitizenHome selectService={selectService} />}
        {view === 'requests' && <CitizenRequests user={user} selectRequest={selectRequest} />}
        {view === 'assistant' && <AssistantPage user={user} />}
        {view === 'wallet' && <CitizenWallet user={user} />}
        {view === 'profile' && <CitizenProfile user={user} onLogout={onLogout} />}
        {view === 'service-detail' && <ServiceDetail serviceCode={selectedServiceCode} setView={setView} user={user} selectRequest={selectRequest} />}
        {view === 'service-form' && <ServiceForm serviceCode={selectedServiceCode} user={user} setView={setView} selectRequest={selectRequest} />}
        {view === 'tracking' && <RequestTracking requestId={selectedRequestId} setView={setView} user={user} />}
        {view === 'payment' && <PaymentScreen requestId={selectedRequestId} setView={setView} user={user} />}
        {view === 'notifications' && <CitizenNotifications user={user} setView={setView} />}
        {view === 'about' && <AboutPage setView={setView} />}
        {view === 'complaints' && <ComplaintsPage user={user} />}
      </main>
      {showBottomNav && <BottomNav view={view} setView={setView} />}
    </div>
  )
}
