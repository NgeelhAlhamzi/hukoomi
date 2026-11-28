import { NextRequest } from 'next/server'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// The Supabase schema has no `wallet_cards` table. To avoid creating a new
// table (per task spec), GET returns empty arrays and mutating methods
// return a friendly Arabic error.

export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    return json({ cards: [] })
  })
}

export async function POST(_req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    return jsonError('المحفظة غير متاحة حالياً', 501)
  })
}

export async function PATCH(_req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    return jsonError('المحفظة غير متاحة حالياً', 501)
  })
}

export async function DELETE(_req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    return jsonError('المحفظة غير متاحة حالياً', 501)
  })
}
