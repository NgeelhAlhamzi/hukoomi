import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/auth'
import { AdminShell } from '@/components/shells/admin-shell'
import { roleToDashboardUrl } from '@/lib/role-routing'

export const dynamic = 'force-dynamic'

/**
 * /admin — landing page for super_admin / admin_general only.
 * Server-side check: read the httpOnly session cookie, fetch the user,
 * and redirect to the correct dashboard if the role doesn't match.
 */
export default async function AdminPage() {
  const user = await getCurrentUser()

  if (!user) {
    // No session — back to login.
    redirect('/')
  }

  const allowedRoles = ['super_admin', 'admin_general']
  if (!allowedRoles.includes(user.role)) {
    // Citizen or employee landing on /admin — send them to their own dashboard.
    redirect(roleToDashboardUrl(user.role))
  }

  return <AdminShell user={user} />
}
