'use server'

import { createServerClient, createAdminClient } from '@/lib/supabase'

// ============================================================
// FAMILY MEMBERS API
// ============================================================

export async function getFamilyMembers(userId: string) {
  const supabase = createServerClient()

  const { data, error } = await supabase
    .from('family_members')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })

  if (error) {
    return { members: [], error: 'فشل تحميل العائلة' }
  }

  return { members: data || [], error: null }
}

export async function addFamilyMember(
  userId: string,
  name: string,
  relation: string,
  idNumber: string | null,
  birthDate: string | null,
  passportNumber: string | null,
  passportExpiry: string | null,
  idCardExpiry: string | null,
  licenseExpiry: string | null
) {
  const supabase = createServerClient()

  const { data, error } = await supabase
    .from('family_members')
    .insert({
      user_id: userId,
      name,
      relation,
      id_number: idNumber,
      birth_date: birthDate,
      passport_number: passportNumber,
      passport_expiry: passportExpiry,
      id_card_expiry: idCardExpiry,
      license_expiry: licenseExpiry,
    })
    .select()
    .single()

  if (error) {
    return { ok: false, error: 'فشل إضافة الفرد' }
  }

  return { ok: true, member: data }
}

export async function updateFamilyMember(id: string, updates: Record<string, unknown>) {
  const supabase = createServerClient()

  const { data, error } = await supabase
    .from('family_members')
    .update(updates)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    return { ok: false, error: 'فشل تعديل الفرد' }
  }

  return { ok: true, member: data }
}

export async function deleteFamilyMember(id: string) {
  const supabase = createServerClient()

  const { error } = await supabase
    .from('family_members')
    .delete()
    .eq('id', id)

  if (error) {
    return { ok: false, error: 'فشل حذف الفرد' }
  }

  return { ok: true }
}

// ============================================================
// VOTES API
// ============================================================

export async function getVoteCount() {
  const supabase = createServerClient()

  const { count, error } = await supabase
    .from('votes')
    .select('*', { count: 'exact', head: true })

  if (error) {
    return { total: 0, error: null }
  }

  return { total: count || 0, error: null }
}

export async function castVote(userId: string | null, deviceId: string | null, phone: string | null, city: string | null) {
  const supabase = createServerClient()

  // Check if already voted
  let query = supabase.from('votes').select('id').limit(1)
  if (userId) {
    query = query.eq('user_id', userId)
  } else if (deviceId) {
    query = query.eq('device_id', deviceId)
  }

  const { data: existing } = await query

  if (existing && existing.length > 0) {
    return { ok: false, error: 'انت صوّتت من قبل، شكراً لك' }
  }

  const { error } = await supabase
    .from('votes')
    .insert({
      user_id: userId,
      device_id: deviceId,
      phone,
      voter_type: userId ? 'user' : 'guest',
      city,
    })

  if (error) {
    return { ok: false, error: 'فشل التصويت' }
  }

  // Get new total
  const { total } = await getVoteCount()

  return { ok: true, total }
}

// ============================================================
// AI CHAT API
// ============================================================

export async function getAiChatSessions(userId: string | null, guestSessionId: string | null) {
  const supabase = createServerClient()

  let query = supabase.from('ai_chat_sessions').select('*').order('updated_at', { ascending: false })
  if (userId) {
    query = query.eq('user_id', userId)
  } else if (guestSessionId) {
    query = query.eq('guest_session_id', guestSessionId)
  }

  const { data, error } = await query

  if (error) {
    return { sessions: [], error: null }
  }

  return { sessions: data || [], error: null }
}

export async function getAiChatMessages(sessionId: string) {
  const supabase = createServerClient()

  const { data, error } = await supabase
    .from('ai_chat_messages')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true })

  if (error) {
    return { messages: [], error: null }
  }

  return { messages: data || [], error: null }
}

export async function saveAiMessage(sessionId: string, role: string, content: string) {
  const supabase = createServerClient()

  const { error } = await supabase
    .from('ai_chat_messages')
    .insert({ session_id: sessionId, role, content })

  return { ok: !error }
}

export async function createAiSession(userId: string | null, guestSessionId: string | null, title: string) {
  const supabase = createServerClient()

  const { data, error } = await supabase
    .from('ai_chat_sessions')
    .insert({
      user_id: userId,
      guest_session_id: guestSessionId,
      title,
    })
    .select()
    .single()

  if (error) {
    return { session: null, error: 'فشل إنشاء المحادثة' }
  }

  return { session: data, error: null }
}

export async function deleteAiSession(sessionId: string) {
  const supabase = createServerClient()

  const { error } = await supabase
    .from('ai_chat_sessions')
    .delete()
    .eq('id', sessionId)

  return { ok: !error }
}
