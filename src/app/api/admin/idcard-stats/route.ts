import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { isAdminRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

// ID Card service ID (from the database)
const IDCARD_SERVICE_ID = '0cd6891b-e147-4c11-aa15-700152d1da40'

// GET real DB counters for the ID card admin dashboard
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me) return jsonError('غير مصرح', 401)
    if (!isAdminRole(me.role)) return jsonError('ممنوع - ليس لديك صلاحية', 403)

    // Count all ID card applications (excluding drafts — drafts are private to the citizen)
    const { count: total, error: totalErr } = await supabase
      .from('applications')
      .select('id', { count: 'exact', head: true })
      .eq('service_id', IDCARD_SERVICE_ID)
      .neq('status', 'draft')

    const { count: pendingReview, error: prErr } = await supabase
      .from('applications')
      .select('id', { count: 'exact', head: true })
      .eq('service_id', IDCARD_SERVICE_ID)
      .eq('status', 'pending_review')

    const { count: underReview, error: urErr } = await supabase
      .from('applications')
      .select('id', { count: 'exact', head: true })
      .eq('service_id', IDCARD_SERVICE_ID)
      .eq('status', 'under_review')

    const { count: approved, error: apErr } = await supabase
      .from('applications')
      .select('id', { count: 'exact', head: true })
      .eq('service_id', IDCARD_SERVICE_ID)
      .eq('status', 'approved')

    const { count: rejected, error: rjErr } = await supabase
      .from('applications')
      .select('id', { count: 'exact', head: true })
      .eq('service_id', IDCARD_SERVICE_ID)
      .eq('status', 'rejected')

    const { count: readyForPickup, error: rfpErr } = await supabase
      .from('applications')
      .select('id', { count: 'exact', head: true })
      .eq('service_id', IDCARD_SERVICE_ID)
      .eq('status', 'ready_for_pickup')

    const { count: completed, error: cpErr } = await supabase
      .from('applications')
      .select('id', { count: 'exact', head: true })
      .eq('service_id', IDCARD_SERVICE_ID)
      .eq('status', 'completed')

    const { count: returnedForCorrection, error: rcErr } = await supabase
      .from('applications')
      .select('id', { count: 'exact', head: true })
      .eq('service_id', IDCARD_SERVICE_ID)
      .eq('status', 'returned_for_correction')

    if (totalErr || prErr || urErr || apErr || rjErr || rfpErr || cpErr || rcErr) {
      console.error('idcard-stats error:', {
        totalErr: totalErr?.message,
        prErr: prErr?.message,
        urErr: urErr?.message,
      })
      return jsonError('فشل تحميل الإحصائيات', 500)
    }

    return json({
      stats: {
        total: total || 0,
        pending_review: pendingReview || 0,
        under_review: underReview || 0,
        approved: approved || 0,
        rejected: rejected || 0,
        ready_for_pickup: readyForPickup || 0,
        completed: completed || 0,
        returned_for_correction: returnedForCorrection || 0,
      },
    })
  })
}
