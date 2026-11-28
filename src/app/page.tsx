import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/auth'
import { roleToDashboardUrl } from '@/lib/role-routing'
import { LoginGate } from '@/components/shells/login-gate'

export const dynamic = 'force-dynamic'

/**
 * `/` — the only publicly visible route.
 *
 * Server-side logic:
 *  - If the user has a valid session cookie -> redirect to their role's dashboard.
 *  - If not -> render the AuthScreen (login / register / forgot-password).
 *
 * No localStorage, no onLogin prop. The session lives in an httpOnly cookie
 * set by /api/auth/login. After successful login the client calls
 * window.location.href = roleToDashboardUrl(role) which reloads this route,
 * the server reads the cookie, and redirects to the right dashboard.
 */
export default async function Home() {
  const user = await getCurrentUser()

  if (user) {
    redirect(roleToDashboardUrl(user.role))
  }

  return <LoginGate />
}
