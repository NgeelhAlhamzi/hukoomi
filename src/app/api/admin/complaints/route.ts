import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { canonicalRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

// GET all complaints (general admin only)
// Supabase `complaints` columns: id, tracking_number, user_id, type, office_name,
// city, description, attachment_path, is_secret, status, admin_response,
// created_at, updated_at (no FK join — fetch user names separately).
export async function GET(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const typeFilter = req.nextUrl.searchParams.get('type')
    const statusFilter = req.nextUrl.searchParams.get('status')

    let query = supabase
      .from('complaints')
      .select(
        'id, tracking_number, user_id, type, office_name, city, description, attachment_path, is_secret, status, admin_response, created_at'
      )
      .order('created_at', { ascending: false })

    if (typeFilter && typeFilter !== 'all') query = query.eq('type', typeFilter)
    if (statusFilter && statusFilter !== 'all') query = query.eq('status', statusFilter)

    const { data: complaints, error } = await query
    if (error) {
      console.error('admin/complaints GET error:', error.message)
      return jsonError('فشل تحميل الشكاوى', 500)
    }

    // Fetch related user names + phones in one separate query (no FK join).
    const rows = (complaints || []) as Record<string, unknown>[]
    const userIds = [
      ...new Set(
        rows.map((c) => c.user_id).filter(Boolean)
      ),
    ] as string[]
    const userMap = new Map<string, { name: string; phone: string }>()
    if (userIds.length > 0) {
      const { data: users } = await supabase
        .from('users')
        .select('id, full_name, phone')
        .in('id', userIds)
      for (const u of (users || []) as { id: string; full_name: string; phone: string }[]) {
        userMap.set(u.id, { name: u.full_name, phone: u.phone })
      }
    }

    return json({
      complaints: rows.map((c) => {
        const isSecret = c.is_secret === true
        const u = c.user_id ? userMap.get(c.user_id as string) : null
        return {
          id: c.id,
          trackingNumber: c.tracking_number,
          type: c.type,
          officeName: c.office_name,
          city: c.city,
          description: c.description,
          attachmentPath: c.attachment_path,
          isSecret,
          status: c.status,
          adminResponse: c.admin_response,
          citizenName: isSecret ? 'مواطن سري' : u?.name || 'غير معروف',
          citizenPhone: isSecret ? 'سري' : u?.phone || '—',
          createdAt: c.created_at
            ? new Date(c.created_at as string).toISOString()
            : new Date().toISOString(),
        }
      }),
    })
  })
}

// PATCH update complaint status / respond
export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { complaintId, action, response } = body as {
      complaintId?: string
      action?: string
      response?: string
    }
    if (!complaintId || !action) return jsonError('حدد الشكوى والإجراء')

    const { data: c, error: findError } = await supabase
      .from('complaints')
      .select('id, tracking_number, user_id, status, admin_response')
      .eq('id', complaintId)
      .limit(1)
      .maybeSingle()
    if (findError || !c) return jsonError('الشكوى غير موجودة', 404)

    let newStatus = c.status as string
    if (action === 'resolve') newStatus = 'resolved'
    else if (action === 'in_progress') newStatus = 'in_progress'
    else if (action === 'respond') {
      if (!response) return jsonError('اكتب الرد')
      newStatus = 'in_progress'
    } else {
      return jsonError('إجراء غير صحيح')
    }

    const { error: updateError } = await supabase
      .from('complaints')
      .update({
        status: newStatus,
        admin_response: response || c.admin_response,
        updated_at: new Date().toISOString(),
      })
      .eq('id', complaintId)

    if (updateError) {
      console.error('admin/complaints PATCH update error:', updateError.message)
      return jsonError('فشل تحديث الشكوى', 500)
    }

    // Best-effort notification to the citizen (notifications table may not exist)
    if (c.user_id) {
      try {
        await supabase.from('notifications').insert({
          user_id: c.user_id,
          title: 'تحديث على شكواك',
          body:
            action === 'resolve'
              ? `شكواك ${c.tracking_number} تم حلها.`
              : `رد الأدمن على شكواك ${c.tracking_number}: ${response || ''}`.slice(0, 120),
          type: 'info',
        })
      } catch {
        /* ignore — table may not exist */
      }
    }

    // Audit log
    try {
      await supabase.from('audit_logs').insert({
        user_id: me.id,
        action: `complaint_${action}`,
        details: c.tracking_number,
      })
    } catch {
      /* ignore */
    }

    return json({ ok: true, status: newStatus })
  })
}
