import { supabase } from '@/lib/supabase'
import { json, handleApiError } from '@/lib/api'
import { DEFAULT_SETTINGS } from '@/lib/constants'

export const runtime = 'nodejs'

// GET public app settings (e.g. hawala phone shown on the payment page).
// No auth required. The `settings` table may or may not exist in the live
// Supabase project, so we try to read it and fall back to DEFAULT_SETTINGS
// on any error (table missing / RLS / network).
export async function GET() {
  return handleApiError(async () => {
    const settings: Record<string, string> = { ...DEFAULT_SETTINGS }

    const { data, error } = await supabase
      .from('settings')
      .select('key, value')

    if (!error && data) {
      for (const row of data as { key: string; value: string | null }[]) {
        if (row.key && row.value != null) settings[row.key] = row.value
      }
    } else if (error) {
      // settings table missing or unreachable — keep DEFAULT_SETTINGS.
      console.error('settings GET (falling back to defaults):', error.message)
    }

    return json({ settings })
  })
}
