import { redirect } from 'next/navigation'
import { getCurrentUserFromAnySource } from '@/lib/auth'
import { AdminShell } from '@/components/shells/admin-shell'
import { roleToDashboardUrl } from '@/lib/role-routing'

export const dynamic = 'force-dynamic'

/**
 * /admin — landing page for super_admin / admin_general only.
 * Server-side check: read the session token from cookie, Authorization header,
 * or URL query param (fallback for WebView/iframe where cookies are blocked).
 */
export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const params = await searchParams
  const user = await getCurrentUserFromAnySource(params)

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
