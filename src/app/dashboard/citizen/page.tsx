import { redirect } from 'next/navigation'
import { getCurrentUserFromAnySource } from '@/lib/auth'
import { CitizenShell } from '@/components/shells/citizen-shell'
import { roleToDashboardUrl } from '@/lib/role-routing'

export const dynamic = 'force-dynamic'

/**
 * /dashboard/citizen — landing page for citizens.
 * Server-side check: read the session token from cookie, Authorization header,
 * or URL query param (fallback for WebView/iframe where cookies are blocked).
 */
export default async function CitizenDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const params = await searchParams
  const user = await getCurrentUserFromAnySource(params)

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
