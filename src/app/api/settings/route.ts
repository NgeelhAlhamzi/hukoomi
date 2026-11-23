import { db } from '@/lib/db'
import { json, handleApiError } from '@/lib/api'
import { DEFAULT_SETTINGS } from '@/lib/constants'

export const runtime = 'nodejs'

// GET public settings (hawala phone shown on payment page) - no auth needed
export async function GET() {
  return handleApiError(async () => {
    const rows = await db.setting.findMany()
    const settings: Record<string, string> = { ...DEFAULT_SETTINGS }
    for (const r of rows) settings[r.key] = r.value
    return json({ settings })
  })
}
