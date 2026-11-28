import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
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
    const rows = await db.setting.findMany()
    const settings: Record<string, string> = { ...DEFAULT_SETTINGS }
    for (const r of rows) settings[r.key] = r.value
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
    // only allow known keys
    const allowed = Object.values(SETTING_KEYS) as string[]
    if (!allowed.includes(key)) return jsonError('مفتاح غير مسموح', 400)
    await db.setting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    })
    await db.activityLog.create({
      data: { userId: me.id, action: 'settings_edit', details: `تعديل إعداد ${key}` },
    })
    return json({ ok: true, settings: { [key]: value } })
  })
}
