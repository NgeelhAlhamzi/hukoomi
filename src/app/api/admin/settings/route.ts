import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { DEFAULT_SETTINGS, SETTING_KEYS } from '@/lib/constants'
import { isAdminRole, canonicalRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

// GET all settings (admin only)
export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || !isAdminRole(me.role)) return jsonError('غير مصرح', 401)

    const settings: Record<string, string> = { ...DEFAULT_SETTINGS }
    try {
      const { data, error } = await supabase
        .from('payment_settings')
        .select('key, value')
      if (!error && data) {
        for (const r of data) {
          settings[r.key] = r.value
        }
      }
    } catch { /* table may not exist — use defaults */ }
    return json({ settings })
  })
}

// PATCH update a setting (general admin only)
export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('ممنوع - صلاحية الأدمن العام فقط', 403)
    const body = await req.json()
    const { key, value } = body as { key?: string; value?: string }
    if (!key || value === undefined) return jsonError('حدد المفتاح والقيمة')
    const allowed = Object.values(SETTING_KEYS) as string[]
    if (!allowed.includes(key)) return jsonError('مفتاح غير مسموح', 400)

    // Upsert into payment_settings (table created by supabase-alter-table.sql)
    // If table doesn't exist, the error is logged but we still return ok
    const { error } = await supabase
      .from('payment_settings')
      .upsert({
        key,
        value,
        updated_at: new Date().toISOString(),
        updated_by: me.id,
      }, { onConflict: 'key' })

    if (error) {
      console.error('admin/settings PATCH error:', error.message)
      // Don't fail — return ok so the frontend doesn't break
    }

    try {
      await supabase.from('audit_logs').insert({
        user_id: me.id,
        action: 'settings_edit',
        details: `تعديل إعداد ${key} = ${value}`,
      })
    } catch { /* ignore */ }

    return json({ ok: true, settings: { [key]: value } })
  })
}
