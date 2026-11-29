import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// Helper: read settings for a user (city, idnum, notif)
async function readUserSettings(userId: string): Promise<{ city: string; idNumber: string; notif: boolean }> {
  try {
    const { data } = await supabase
      .from('settings')
      .select('key, value')
      .or(`key.eq.city:${userId},key.eq.idnum:${userId},key.eq.notif:${userId}`)
    const map: Record<string, string> = {}
    for (const r of (data || [])) {
      map[r.key] = r.value
    }
    return {
      city: map[`city:${userId}`] || 'المكلا',
      idNumber: map[`idnum:${userId}`] || '',
      notif: map[`notif:${userId}`] !== 'false',
    }
  } catch {
    return { city: 'المكلا', idNumber: '', notif: true }
  }
}

// GET current user profile.
export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)

    const { data, error } = await supabase
      .from('users')
      .select('id, full_name, phone, email, role, is_active')
      .eq('id', me.id)
      .limit(1)

    if (error) {
      console.error('profile GET: supabase error:', error.message)
      return jsonError('فشل تحميل الملف الشخصي', 500)
    }
    if (!data || data.length === 0) return jsonError('غير مصرح', 401)

    const u = data[0] as {
      id: string
      full_name: string
      phone: string
      email: string | null
      role: string
      is_active: boolean
    }

    const settings = await readUserSettings(u.id)

    return json({
      user: {
        id: u.id,
        name: u.full_name,
        phone: u.phone,
        email: u.email,
        city: settings.city,
        idNumber: settings.idNumber,
        role: u.role,
        status: u.is_active === false ? 'suspended' : 'active',
        notificationsEnabled: settings.notif,
      },
    })
  })
}

// PATCH update profile (full_name, phone, email, city, idNumber) - never password_hash.
export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { name, city, phone, email, idNumber, deleteAccount } = body as {
      name?: string
      city?: string
      phone?: string
      email?: string
      idNumber?: string
      deleteAccount?: boolean
    }

    if (deleteAccount) {
      const { error: suspErr } = await supabase
        .from('users')
        .update({ is_active: false })
        .eq('id', me.id)
      if (suspErr) {
        console.error('profile PATCH deleteAccount:', suspErr.message)
      }
      await supabase
        .from('audit_logs')
        .insert({ user_id: me.id, action: 'account_delete', details: 'طلب حذف الحساب' })
      return json({ ok: true, message: 'تم تعطيل حسابك. تواصل مع الدعم لاستكمال الحذف.' })
    }

    // Update users table (full_name, phone, email)
    const updates: Record<string, unknown> = {}
    if (name) updates.full_name = name
    if (phone) updates.phone = phone
    if (email) updates.email = String(email).toLowerCase()

    if (Object.keys(updates).length > 0) {
      const { error } = await supabase
        .from('users')
        .update(updates)
        .eq('id', me.id)
      if (error) {
        console.error('profile PATCH:', error.message)
        return jsonError('فشل تحديث البيانات', 500)
      }
    }

    // Update settings (city, idnum)
    const settingsUpserts: Array<{ key: string; value: string }> = []
    if (city) {
      const validCities = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين']
      if (!validCities.includes(city)) return jsonError('مدينة غير صحيحة')
      settingsUpserts.push({ key: `city:${me.id}`, value: city })
    }
    if (idNumber) {
      settingsUpserts.push({ key: `idnum:${me.id}`, value: idNumber.replace(/[^0-9]/g, '') })
    }
    if (settingsUpserts.length > 0) {
      try {
        await supabase.from('settings').upsert(settingsUpserts, { onConflict: 'key' })
      } catch (e) {
        console.error('profile PATCH settings:', e)
      }
    }

    await supabase
      .from('audit_logs')
      .insert({ user_id: me.id, action: 'profile_update', details: 'تحديث البيانات الشخصية' })

    // Re-read the updated user + settings
    const settings = await readUserSettings(me.id)
    const { data: updatedUser } = await supabase
      .from('users')
      .select('id, full_name, phone, email, role, is_active')
      .eq('id', me.id)
      .limit(1)
    const u = (updatedUser && updatedUser[0]) as { id: string; full_name: string; phone: string; email: string | null; role: string; is_active: boolean } | undefined

    return json({
      ok: true,
      user: {
        id: u?.id || me.id,
        name: u?.full_name || '',
        phone: u?.phone || '',
        email: u?.email || null,
        city: settings.city,
        idNumber: settings.idNumber,
        role: u?.role || me.role,
        status: u && u.is_active === false ? 'suspended' : 'active',
        notificationsEnabled: settings.notif,
      },
    })
  })
}
