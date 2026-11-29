import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/auth'
import { roleToDashboardUrl } from '@/lib/role-routing'
import { TaxDashboard } from '@/components/admin/tax-dashboard'

export const dynamic = 'force-dynamic'

/**
 * /dashboard/tax — landing page for tax_admin (سداد الضرائب).
 * Server-side check: read the httpOnly session cookie, fetch the user,
 * and redirect to the correct dashboard if the role doesn't match.
 */
export default async function TaxDashboardPage() {
  const user = await getCurrentUser()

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
