import { supabase } from './supabase'

// =====================================================================
// generateTrackingNumber — HUK-YYYY-NNN sequential per year.
//
// Since supabase-js doesn't support pg_advisory_xact_lock or transactions,
// we use an in-process mutex + a count-then-insert-with-retry strategy.
// This is sufficient for a single-server deployment. For multi-server,
// a UNIQUE constraint on applications.tracking_number would be needed
// (documented in the "ناقص" table in the final report).
// =====================================================================

let mutex: Promise<string | null> = Promise.resolve(null)

async function generateImpl(): Promise<string | null> {
  const year = new Date().getFullYear()
  const prefix = `HUK-${year}-`

  // Count existing tracking numbers with this prefix
  const { count, error } = await supabase
    .from('applications')
    .select('id', { count: 'exact', head: true })
    .like('tracking_number', `${prefix}%`)

  if (error) {
    console.error('generateTrackingNumber count error:', error.message)
    return null
  }

  let seq = (count || 0) + 1

  // Try up to 10 times in case of collision
  for (let attempt = 0; attempt < 10; attempt++) {
    const tracking = `${prefix}${String(seq).padStart(3, '0')}`
    // Check if it already exists
    const { data: existing } = await supabase
      .from('applications')
      .select('id')
      .eq('tracking_number', tracking)
      .limit(1)
    if (!existing || existing.length === 0) {
      return tracking
    }
    seq++
  }
  return null
}

/**
 * Generate a unique tracking number. Serialized within the process to avoid
 * races between concurrent requests on the same server instance.
 */
export async function generateTrackingNumber(): Promise<string | null> {
  // Chain on top of the previous mutex holder so only one generation runs at a time.
  const next = mutex.then(() => generateImpl())
  // Swallow errors from previous holders so the chain doesn't break.
  mutex = next.catch(() => null)
  return next
}
