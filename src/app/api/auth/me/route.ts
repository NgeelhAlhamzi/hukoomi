import { supabase } from '@/lib/supabase'
import { NextResponse } from 'next/server'

// ============================================================
// API ROUTE: /api/auth/me
// Get user by id from query param (stored in localStorage on client)
// ============================================================

import { NextRequest } from 'next/server'

export async function GET(req: NextRequest) {
  try {
    const userId = req.nextUrl.searchParams.get('userId')
    if (!userId) {
      return NextResponse.json({ user: null })
    }

    const { data: user } = await supabase
      .from('users')
      .select('id, full_name, phone, email, username, role, status, city')
      .eq('id', userId)
      .limit(1)

    if (!user || user.length === 0) {
      return NextResponse.json({ user: null })
    }

    return NextResponse.json({
      user: {
        id: user[0].id,
        name: user[0].full_name,
        phone: user[0].phone,
        email: user[0].email,
        username: user[0].username,
        role: user[0].role,
        status: user[0].status,
        city: user[0].city,
      },
    })
  } catch {
    return NextResponse.json({ user: null })
  }
}
