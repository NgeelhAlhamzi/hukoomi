import { supabase } from '@/lib/supabase'
import { NextResponse } from 'next/server'

// ============================================================
// API ROUTE: /api/auth/logout
// No supabase.auth - just return ok (session is in localStorage)
// ============================================================

export async function POST() {
  return NextResponse.json({ ok: true })
}
