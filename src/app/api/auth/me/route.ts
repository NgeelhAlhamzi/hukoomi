import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return json({ user: null })
    return json({ user: me })
  })
}

// For admin forcing seed test
export async function POST() {
  return handleApiError(async () => {
    return json({ user: await getCurrentUser() })
  })
}
