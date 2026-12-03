import { redirect } from 'next/navigation'
import { getCurrentUserFromAnySource } from '@/lib/auth'
import { roleToDashboardUrl } from '@/lib/role-routing'
import { GuestApp } from '@/components/shells/guest-app'

export const dynamic = 'force-dynamic'

/**
 * `/` — the only publicly visible route.
 *
 * Server-side logic:
 *  - If the user has a valid session (cookie, Authorization header, or token
 *    query param) -> redirect to their role's dashboard.
 *  - If not -> render the GuestApp.
 */
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const params = await searchParams
  const user = await getCurrentUserFromAnySource(params)

  if (user) {
    redirect(roleToDashboardUrl(user.role))
  }

  return <GuestApp />
}
