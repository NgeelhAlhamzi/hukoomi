import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase URL or Anon Key not set in .env.local')
}

/**
 * Supabase browser client - safe to use in client components.
 */
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})

/**
 * Supabase server client - for API routes.
 * Uses anon key + RLS.
 */
export function createServerClient() {
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}

/**
 * Supabase admin client - bypasses RLS.
 * Uses service role key. If not set, falls back to anon key
 * (which means RLS applies - some operations may fail).
 */
export function createAdminClient() {
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  if (serviceKey && serviceKey !== 'PUT_YOUR_SERVICE_ROLE_KEY_HERE') {
    return createClient(supabaseUrl, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  }
  // Fallback: use anon key (RLS will apply)
  console.warn('SUPABASE_SERVICE_ROLE_KEY not set - using anon key fallback. Admin operations may fail due to RLS.')
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}
