import { db } from '@/lib/db'
import { getCurrentUser, getCurrentUserRaw } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

export async function GET() {
  return handleApiError(async () => {
    // Check raw status first to surface pending/rejected state to UI
    const raw = await getCurrentUserRaw()
    if (raw && raw.status === 'pending_approval') {
      return json({ user: null, pendingApproval: true })
    }
    if (raw && raw.status === 'rejected') {
      return json({ user: null, rejected: true })
    }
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
