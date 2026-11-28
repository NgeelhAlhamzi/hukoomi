import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { canonicalRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

// ============================================================
// Pending-approval waitlist (general admin only)
// ------------------------------------------------------------
// The Supabase `users` table has no `status` column. We use
// `is_active = false` as a proxy for "pending approval".
//   - approve  => set is_active = true
//   - reject   => delete the row
// All actions are logged to `audit_logs`.
// ============================================================

// GET list of pending-approval accounts
export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)

    const { data: pending, error } = await supabase
      .from('users')
      .select('id, full_name, phone, email, username, role, created_at')
      .eq('is_active', false)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('admin/waitlist GET error:', error.message)
      return jsonError('فشل تحميل قائمة الانتظار', 500)
    }

    const rows = (pending || []) as Record<string, unknown>[]
    return json({
      pending: rows.map((u) => ({
        id: u.id,
        name: u.full_name,
        phone: u.phone,
        idNumber: null, // not present in Supabase users table
        city: 'المكلا', // not present in Supabase users table
        createdAt: u.created_at
          ? new Date(u.created_at as string).toISOString()
          : new Date().toISOString(),
      })),
      count: rows.length,
    })
  })
}

// PATCH approve/reject a pending account
export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { userId, action } = body as { userId?: string; action?: string }
    if (!userId || !action) return jsonError('حدد المستخدم والإجراء')
    if (action !== 'approve' && action !== 'reject') return jsonError('إجراء غير صحيح')

    const { data: target, error: findError } = await supabase
      .from('users')
      .select('id, full_name, is_active')
      .eq('id', userId)
      .limit(1)
      .maybeSingle()
    if (findError || !target) return jsonError('المستخدم غير موجود', 404)
    // No `status` column — `is_active = false` is our pending proxy.
    if (target.is_active === true) return jsonError('هذا الحساب ليس في الانتظار', 400)

    if (action === 'approve') {
      const { error: updateError } = await supabase
        .from('users')
        .update({ is_active: true })
        .eq('id', userId)
      if (updateError) {
        console.error('admin/waitlist PATCH approve error:', updateError.message)
        return jsonError('فشل قبول الحساب', 500)
      }

      // Best-effort welcome notification (table may not exist)
      try {
        await supabase.from('notifications').insert({
          user_id: userId,
          title: 'تم قبول حسابك',
          body: 'أهلاً بك في حكومي، ابدأ طلبك الآن.',
          type: 'info',
        })
      } catch {
        /* ignore */
      }

      try {
        await supabase.from('audit_logs').insert({
          user_id: me.id,
          action: 'user_approve',
          details: `قبول حساب ${target.full_name}`,
        })
      } catch {
        /* ignore */
      }

      return json({ ok: true, status: 'active' })
    }

    // action === 'reject' → delete the user
    const { error: deleteError } = await supabase
      .from('users')
      .delete()
      .eq('id', userId)
    if (deleteError) {
      console.error('admin/waitlist PATCH reject error:', deleteError.message)
      return jsonError('فشل رفض الحساب', 500)
    }

    try {
      await supabase.from('audit_logs').insert({
        user_id: me.id,
        action: 'user_reject',
        details: `رفض حساب ${target.full_name}`,
      })
    } catch {
      /* ignore */
    }

    return json({ ok: true, status: 'rejected' })
  })
}
