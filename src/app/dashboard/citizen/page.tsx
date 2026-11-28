import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/auth'
import { CitizenShell } from '@/components/shells/citizen-shell'
import { roleToDashboardUrl } from '@/lib/role-routing'

export const dynamic = 'force-dynamic'

/**
 * /dashboard/citizen — landing page for citizens.
 * Server-side check: read the httpOnly session cookie, fetch the user,
 * and redirect to the correct dashboard if the role doesn't match.
 */
export default async function CitizenDashboardPage() {
  const user = await getCurrentUser()

  if (!user) {
    redirect('/')
  }

  // Only citizens (or accounts not in any admin/employee role) land here.
  const citizenRoles = ['citizen']
  if (!citizenRoles.includes(user.role)) {
    redirect(roleToDashboardUrl(user.role))
  }

  return <CitizenShell user={user} />
}
