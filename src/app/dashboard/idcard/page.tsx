import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/auth'
import { AdminShell } from '@/components/shells/admin-shell'
import { roleToDashboardUrl } from '@/lib/role-routing'

export const dynamic = 'force-dynamic'

/**
 * /dashboard/idcard — landing page for admin_idcard (civil registry employee).
 * Server-side check: read the httpOnly session cookie, fetch the user,
 * and redirect to the correct dashboard if the role doesn't match.
 */
export default async function IdCardDashboardPage() {
  const user = await getCurrentUser()

  if (!user) {
    redirect('/')
  }

  const allowedRoles = ['admin_idcard', 'idcard']
  if (!allowedRoles.includes(user.role)) {
    redirect(roleToDashboardUrl(user.role))
  }

  return <AdminShell user={user} />
}
