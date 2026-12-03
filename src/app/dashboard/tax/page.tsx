import { redirect } from 'next/navigation'
import { getCurrentUserFromAnySource } from '@/lib/auth'
import { roleToDashboardUrl } from '@/lib/role-routing'
import { TaxDashboard } from '@/components/admin/tax-dashboard'

export const dynamic = 'force-dynamic'

/**
 * /dashboard/tax — landing page for tax_admin (سداد الضرائب).
 * Server-side check: read the session token from cookie, Authorization header,
 * or URL query param (fallback for WebView/iframe where cookies are blocked).
 */
export default async function TaxDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const params = await searchParams
  const user = await getCurrentUserFromAnySource(params)

  if (!user) {
    redirect('/')
  }

  // Only tax_admin can land here
  const allowedRoles = ['tax_admin']
  if (!allowedRoles.includes(user.role)) {
    redirect(roleToDashboardUrl(user.role))
  }

  return <TaxDashboard />
}
