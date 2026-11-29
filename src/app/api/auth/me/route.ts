import { getCurrentUser, getCurrentUserRaw } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

export async function GET() {
  return handleApiError(async () => {
    // Check raw status first to surface pending/rejected state to UI
    const raw = await getCurrentUserRaw()
    if (raw && !raw.is_active) {
      return json({ user: null, suspended: true })
    }
    const me = await getCurrentUser()
    if (!me) return json({ user: null })
    // Return only safe fields — never password_hash
    return json({
      user: {
        id: me.id,
        full_name: me.name,
        name: me.name,
        username: me.username,
        phone: me.phone,
        email: me.email,
        role: me.role,
      },
    })
  })
}

// For admin forcing seed test
export async function POST() {
  return handleApiError(async () => {
    return json({ user: await getCurrentUser() })
  })
}

// Keep jsonError import used (some callers may rely on it)
export { jsonError }
