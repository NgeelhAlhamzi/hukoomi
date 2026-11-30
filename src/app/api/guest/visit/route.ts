import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { json, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// POST: log a guest visit (no auth required, no personal data).
// Stores in audit_logs with action='guest_visit'.
export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const body = await req.json().catch(() => ({}))
    const { city, page } = body as { city?: string; page?: string }

    try {
      await supabase.from('audit_logs').insert({
        user_id: null,
        action: 'guest_visit',
        details: JSON.stringify({ city: city || null, page: page || '/', ts: new Date().toISOString() }),
      })
    } catch { /* ignore */ }

    return json({ ok: true })
  })
}
