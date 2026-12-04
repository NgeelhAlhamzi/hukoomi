import { redirect } from 'next/navigation'
import { getCurrentUserFromAnySource } from '@/lib/auth'
import { roleToDashboardUrl } from '@/lib/role-routing'
import { RegisterPageClient } from './page-client'

export const dynamic = 'force-dynamic'

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const params = await searchParams
  const user = await getCurrentUserFromAnySource(params)
  if (user) {
    redirect(roleToDashboardUrl(user.role))
  }
  return <RegisterPageClient />
}
