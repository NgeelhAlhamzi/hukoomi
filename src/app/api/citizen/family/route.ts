import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// public.family_members columns (per src/lib/supabase-misc.ts):
//   id, user_id, name, relation, id_number, birth_date, passport_number,
//   passport_expiry, id_card_expiry, license_expiry, created_at
//
// The Prisma schema used camelCase, so we map snake_case → camelCase here to
// keep the frontend payload identical.

type FamilyMemberRow = {
  id: string
  user_id: string
  name: string
  relation: string
  id_number: string | null
  birth_date: string | null
  passport_number: string | null
  passport_expiry: string | null
  id_card_expiry: string | null
  license_expiry: string | null
  created_at: string
}

function toCamel(r: FamilyMemberRow) {
  return {
    id: r.id,
    userId: r.user_id,
    name: r.name,
    relation: r.relation,
    idNumber: r.id_number,
    birthDate: r.birth_date,
    passportNumber: r.passport_number,
    passportExpiry: r.passport_expiry,
    idCardExpiry: r.id_card_expiry,
    licenseExpiry: r.license_expiry,
    createdAt: r.created_at,
  }
}

// camelCase (frontend) → snake_case (db) for updates
const CAMEL_TO_SNAKE: Record<string, string> = {
  name: 'name',
  relation: 'relation',
  idNumber: 'id_number',
  birthDate: 'birth_date',
  passportNumber: 'passport_number',
  passportExpiry: 'passport_expiry',
  idCardExpiry: 'id_card_expiry',
  licenseExpiry: 'license_expiry',
}

// GET family members of current user (private - never shown to admin)
export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    const { data, error } = await supabase
      .from('family_members')
      .select('*')
      .eq('user_id', me.id)
      .order('created_at', { ascending: true })

    if (error) {
      console.error('family GET:', error.message)
      return json({ members: [] })
    }

    return json({ members: (data || []).map((m) => toCamel(m as FamilyMemberRow)) })
  })
}

// POST add a family member
export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const body = await req.json()
    const {
      name,
      relation,
      idNumber,
      birthDate,
      passportNumber,
      passportExpiry,
      idCardExpiry,
      licenseExpiry,
    } = body as {
      name?: string
      relation?: string
      idNumber?: string
      birthDate?: string
      passportNumber?: string
      passportExpiry?: string
      idCardExpiry?: string
      licenseExpiry?: string
    }
    if (!name || !relation) return jsonError('الاسم وصلة القرابة مطلوبان')
    const validRelations = ['زوج', 'زوجة', 'ابن', 'ابنة', 'أب', 'أم', 'أخ', 'أخت']
    if (!validRelations.includes(relation)) return jsonError('صلة قرابة غير صحيحة')

    const { data, error } = await supabase
      .from('family_members')
      .insert({
        user_id: me.id,
        name: name.trim(),
        relation,
        id_number: idNumber?.trim() || null,
        birth_date: birthDate || null,
        passport_number: passportNumber?.trim() || null,
        passport_expiry: passportExpiry || null,
        id_card_expiry: idCardExpiry || null,
        license_expiry: licenseExpiry || null,
      })
      .select('*')
      .single()

    if (error) {
      console.error('family POST:', error.message)
      return jsonError('فشل إضافة الفرد', 500)
    }

    return json({ ok: true, member: toCamel(data as FamilyMemberRow) })
  })
}

// PATCH edit a family member
export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { id, ...updates } = body as { id?: string } & Record<string, unknown>
    if (!id) return jsonError('حدد الفرد')

    // Verify ownership before updating.
    const { data: existing, error: lookupErr } = await supabase
      .from('family_members')
      .select('id, user_id')
      .eq('id', id)
      .limit(1)
    if (lookupErr) {
      console.error('family PATCH lookup:', lookupErr.message)
      return jsonError('فشل تعديل الفرد', 500)
    }
    if (!existing || existing.length === 0) return jsonError('غير موجود', 404)
    if (existing[0].user_id !== me.id) return jsonError('غير موجود', 404)

    const data: Record<string, unknown> = {}
    for (const k of Object.keys(CAMEL_TO_SNAKE)) {
      if (k in updates) data[CAMEL_TO_SNAKE[k]] = (updates as Record<string, unknown>)[k]
    }

    const { data: updated, error } = await supabase
      .from('family_members')
      .update(data)
      .eq('id', id)
      .select('*')
      .single()

    if (error) {
      console.error('family PATCH:', error.message)
      return jsonError('فشل تعديل الفرد', 500)
    }

    return json({ ok: true, member: toCamel(updated as FamilyMemberRow) })
  })
}

// DELETE a family member
export async function DELETE(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const id = req.nextUrl.searchParams.get('id')
    if (!id) return jsonError('حدد الفرد')

    const { data: existing, error: lookupErr } = await supabase
      .from('family_members')
      .select('id, user_id')
      .eq('id', id)
      .limit(1)
    if (lookupErr) {
      console.error('family DELETE lookup:', lookupErr.message)
      return jsonError('فشل حذف الفرد', 500)
    }
    if (!existing || existing.length === 0) return jsonError('غير موجود', 404)
    if (existing[0].user_id !== me.id) return jsonError('غير موجود', 404)

    const { error } = await supabase.from('family_members').delete().eq('id', id)
    if (error) {
      console.error('family DELETE:', error.message)
      return jsonError('فشل حذف الفرد', 500)
    }

    return json({ ok: true })
  })
}
