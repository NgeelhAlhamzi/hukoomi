import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

const VOTE_TARGET = 10000

// GET vote count (public). Checks my-vote state for logged-in user OR guest device.
// public.votes columns: id, user_id, device_id, phone, voter_type, city
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const { count, error } = await supabase
      .from('votes')
      .select('*', { count: 'exact', head: true })

    if (error) {
      console.error('votes GET count:', error.message)
    }
    const total = count || 0

    const me = await getCurrentUser()
    let myVote = false
    if (me) {
      const { data: existing } = await supabase
        .from('votes')
        .select('id')
        .eq('user_id', me.id)
        .limit(1)
      myVote = !!(existing && existing.length > 0)
    } else {
      const deviceId = req.headers.get('x-device-id') || ''
      if (deviceId) {
        const { data: existing } = await supabase
          .from('votes')
          .select('id')
          .eq('device_id', deviceId)
          .limit(1)
        myVote = !!(existing && existing.length > 0)
      }
    }

    return json({
      total,
      target: VOTE_TARGET,
      percent: Math.round((total / VOTE_TARGET) * 100),
      myVote,
    })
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
      const { data: existing } = await supabase
        .from('votes')
        .select('id')
        .eq('user_id', me.id)
        .limit(1)
      if (existing && existing.length > 0) {
        return jsonError('انت صوّتت من قبل، شكراً لك', 409)
      }
      const { error: insertErr } = await supabase.from('votes').insert({
        user_id: me.id,
        phone: me.phone,
        city: city || me.city || null,
        voter_type: 'user',
      })
      if (insertErr) {
        console.error('votes POST user insert:', insertErr.message)
        return jsonError('فشل التصويت', 500)
      }
    } else {
      // Guest vote - one per device id
      if (!deviceId) {
        deviceId = `dev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      }
      const { data: existing } = await supabase
        .from('votes')
        .select('id')
        .eq('device_id', deviceId)
        .limit(1)
      if (existing && existing.length > 0) {
        return jsonError('انت صوّتت من قبل، شكراً لك', 409)
      }
      const { error: insertErr } = await supabase.from('votes').insert({
        device_id: deviceId,
        city,
        voter_type: 'guest',
      })
      if (insertErr) {
        console.error('votes POST guest insert:', insertErr.message)
        return jsonError('فشل التصويت', 500)
      }
    }

    const { count } = await supabase
      .from('votes')
      .select('*', { count: 'exact', head: true })
    const total = count || 0
    return json({ ok: true, total, number: total })
  })
}
