import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// GET vote count (public). Checks my-vote state for logged-in user OR guest device.
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const total = await db.vote.count()
    const target = 10000
    const me = await getCurrentUser()
    let myVote = false
    if (me) {
      const existing = await db.vote.findFirst({ where: { userId: me.id } })
      myVote = !!existing
    } else {
      // guest: check by device id header
      const deviceId = req.headers.get('x-device-id') || ''
      if (deviceId) {
        const existing = await db.vote.findFirst({ where: { deviceId } })
        myVote = !!existing
      }
    }
    return json({ total, target, percent: Math.round((total / target) * 100), myVote })
  })
}

// POST vote - works for logged-in users (by userId) AND guests (by device id).
// One vote per identity.
export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    let deviceId = req.headers.get('x-device-id') || ''
    let city: string | null = null
    try {
      const body = await req.json().catch(() => ({}))
      if (body.deviceId && !deviceId) deviceId = body.deviceId
      if (body.city) city = body.city
    } catch {
      // ignore body parse
    }

    if (me) {
      // Registered user vote - one per user
      const existing = await db.vote.findFirst({ where: { userId: me.id } })
      if (existing) {
        return jsonError('انت صوّتت من قبل، شكراً لك', 409)
      }
      await db.vote.create({
        data: { userId: me.id, phone: me.phone, city: me.city, voterType: 'user' },
      })
    } else {
      // Guest vote - one per device id
      if (!deviceId) {
        // generate a fallback device id
        deviceId = `dev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      }
      const existing = await db.vote.findFirst({ where: { deviceId } })
      if (existing) {
        return jsonError('انت صوّتت من قبل، شكراً لك', 409)
      }
      await db.vote.create({
        data: { deviceId, city, voterType: 'guest' },
      })
    }
    const total = await db.vote.count()
    return json({ ok: true, total, number: total })
  })
}
