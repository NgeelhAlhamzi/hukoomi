import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { canonicalRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

// ============================================================
// Guest visitors stats
// ------------------------------------------------------------
// The Supabase schema for this project does not include a
// `guest_visitors` table. To keep the frontend working, we
// return an empty (zeroed) response for GET and accept POST
// silently, logging the visit attempt to `audit_logs`.
// ============================================================

// GET guest visit stats (general admin only)
export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)

    return json({
      totalVisits: 0,
      todayVisits: 0,
      topPage: '—',
      visits: [],
    })
  })
}

// POST guest visit log — accepted silently and logged to audit_logs.
export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)

    let body: unknown = {}
    try {
      body = await req.json()
    } catch {
      body = {}
    }

    try {
      await supabase.from('audit_logs').insert({
        user_id: me.id,
        action: 'guest_visit_logged',
        details:
          typeof body === 'string'
            ? body.slice(0, 500)
            : JSON.stringify(body).slice(0, 500),
      })
    } catch {
      /* ignore audit log failures */
    }

    return json({ ok: true })
  })
}
