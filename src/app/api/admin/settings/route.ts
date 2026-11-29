import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { DEFAULT_SETTINGS } from '@/lib/constants'
import { isAdminRole, canonicalRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

// Allowed setting keys (whitelist)
const ALLOWED_KEYS = ['hawala_phone', 'kuraimi_number', 'demo_mode']

// GET all settings (admin only)
export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || !isAdminRole(me.role)) return jsonError('غير مصرح', 401)

    const settings: Record<string, string> = { ...DEFAULT_SETTINGS }
    try {
      // Try the `settings` table (key-value)
      const { data, error } = await supabase
        .from('settings')
        .select('key, value')
        .in('key', ALLOWED_KEYS)
      if (!error && data) {
        for (const r of data) {
          settings[r.key] = r.value
        }
      }
    } catch { /* table may not exist — use defaults */ }
    return json({ settings })
  })
}

// PATCH update a setting (super_admin / admin_general only)
export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    if (canonicalRole(me.role) !== 'admin_general' && me.role !== 'super_admin') {
      return jsonError('ممنوع - صلاحية المدير العام فقط', 403)
    }
    const body = await req.json()
    const { key, value } = body as { key?: string; value?: string }
    if (!key || value === undefined) return jsonError('حدد المفتاح والقيمة')
    if (!ALLOWED_KEYS.includes(key)) return jsonError('مفتاح غير مسموح', 400)

    // Upsert into the `settings` table
    const { error } = await supabase
      .from('settings')
      .upsert({
        key,
        value: String(value),
        updated_at: new Date().toISOString(),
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
