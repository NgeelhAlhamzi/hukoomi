import { redirect } from 'next/navigation'
import { getCurrentUserFromAnySource } from '@/lib/auth'
import { AdminShell } from '@/components/shells/admin-shell'
import { roleToDashboardUrl } from '@/lib/role-routing'

export const dynamic = 'force-dynamic'

/**
 * /dashboard/business — landing page for admin_business (commercial registry employee).
 * Server-side check: read the session token from cookie, Authorization header,
 * or URL query param (fallback for WebView/iframe where cookies are blocked).
 */
export default async function BusinessDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const params = await searchParams
  const user = await getCurrentUserFromAnySource(params)

  if (!user) {
    redirect('/')
  }

  const allowedRoles = ['admin_business', 'business']
  if (!allowedRoles.includes(user.role)) {
    redirect(roleToDashboardUrl(user.role))
  }

  return <AdminShell user={user} />
}
