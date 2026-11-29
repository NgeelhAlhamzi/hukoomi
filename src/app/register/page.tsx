import { redirect } from 'next/navigation'
import { getCurrentUser } from '@/lib/auth'
import { roleToDashboardUrl } from '@/lib/role-routing'
import { RegisterPageClient } from './page-client'

export const dynamic = 'force-dynamic'

export default async function RegisterPage() {
  const user = await getCurrentUser()
  if (user) {
    redirect(roleToDashboardUrl(user.role))
  }
  return <RegisterPageClient />
}
