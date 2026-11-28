import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'

export const runtime = 'nodejs'

// GET current user profile.
// public.users columns: id, full_name, phone, email, username, password_hash,
// role, is_active, created_at (no city column). We always return city as 'المكلا'.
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

    return json({
      user: {
        id: u.id,
        name: u.full_name,
        phone: u.phone,
        email: u.email,
        city: 'المكلا',
        role: u.role,
        status: u.is_active === false ? 'suspended' : 'active',
      },
    })
  })
}

// PATCH update profile (full_name, phone, email, city) - never password_hash.
// The `users` table currently has no `city` column, so city is accepted but
// not persisted; we still return it as 'المكلا' to keep the frontend happy.
export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { name, city, phone, email, deleteAccount } = body as {
      name?: string
      city?: string
      phone?: string
      email?: string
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

    if (!name) return jsonError('الاسم مطلوب')
    const validCities = ['المكلا', 'عدن', 'صنعاء', 'إب', 'تعز', 'أبين']
    if (city && !validCities.includes(city)) return jsonError('مدينة غير صحيحة')

    const updates: Record<string, unknown> = { full_name: name }
    if (phone) updates.phone = phone
    if (email) updates.email = String(email).toLowerCase()

    const { data, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', me.id)
      .select('id, full_name, phone, email, role, is_active')
      .limit(1)

    if (error) {
      console.error('profile PATCH:', error.message)
      return jsonError('فشل تحديث البيانات', 500)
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

    await supabase
      .from('audit_logs')
      .insert({ user_id: me.id, action: 'profile_update', details: 'تحديث البيانات الشخصية' })

    return json({
      ok: true,
      user: {
        id: u.id,
        name: u.full_name,
        phone: u.phone,
        email: u.email,
        city: 'المكلا',
        role: u.role,
        status: u.is_active === false ? 'suspended' : 'active',
      },
    })
  })
}
