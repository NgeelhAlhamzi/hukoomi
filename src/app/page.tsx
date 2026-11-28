import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/auth'
import { roleToDashboardUrl } from '@/lib/role-routing'
import { GuestApp } from '@/components/shells/guest-app'

export const dynamic = 'force-dynamic'

/**
 * `/` — the only publicly visible route.
 *
 * Server-side logic:
 *  - If the user has a valid session cookie -> redirect to their role's dashboard.
 *  - If not -> render the GuestApp (CitizenApp in guest mode + AuthRequiredDialog).
 *
 * Guests can browse services, pick a city, see service details, and use the
 * Hukoomi assistant. When they try to start a request or access protected
 * features, the AuthRequiredDialog opens. After login, the client redirects
 * to the role-based dashboard via window.location.href.
 *
 * No localStorage, no onLogin prop. Session lives in an httpOnly cookie.
 */
export default async function Home() {
  const user = await getCurrentUser()

  if (user) {
    redirect(roleToDashboardUrl(user.role))
  }

  return <GuestApp />
}
