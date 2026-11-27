import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// POST: toggle or set theme (light/dark) for current user - saved in DB
export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    const body = await req.json().catch(() => ({}))
    const theme = (body as { theme?: string }).theme

    if (theme !== 'light' && theme !== 'dark') {
      return jsonError('الوضع غير صحيح')
    }

    await db.user.update({
      where: { id: me.id },
      data: { theme },
    })

    await db.activityLog.create({
      data: { userId: me.id, action: 'theme_change', details: `تغيير الوضع إلى ${theme === 'dark' ? 'ليلي' : 'نهاري'}` },
    })

    return json({ ok: true, theme })
  })
}
