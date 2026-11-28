import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { canonicalRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)

    const { data, error } = await supabase
      .from('offices')
      .select('id, name, city, address, phone, created_at')
      .order('city', { ascending: true })

    if (error) {
      console.error('admin/offices GET error:', error.message)
      return jsonError('فشل تحميل المكاتب', 500)
    }

    // Infer service code from office name (no service_code column in DB)
    function inferServiceCode(name: string): string {
      if (/جواز/.test(name)) return 'PASSPORT'
      if (/أحوال|بطاقة/.test(name)) return 'ID-CARD'
      if (/رخص/.test(name)) return 'LICENSE'
      if (/تجاري/.test(name)) return 'BUSINESS'
      if (/مرور|سير/.test(name)) return 'TRAFFIC'
      return ''
    }

    const offices = (data || []).map((o: Record<string, unknown>) => ({
      id: o.id,
      name: o.name,
      city: o.city || 'المكلا',
      serviceCode: inferServiceCode((o.name as string) || ''),
      serviceName: o.name,
      address: o.address || 'يتم التأكيد من المكتب',
      phone: o.phone || 'يتم التأكيد من المكتب',
      manager: null,
      notes: null,
      confirmed: true,
    }))

    return json({ offices })
  })
}

export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { officeId, name, city, address, phone, manager } = body as {
      officeId?: string; name?: string; city?: string; address?: string; phone?: string; manager?: string
    }
    if (!officeId) return jsonError('حدد المكتب')

    const { data: existing, error: findError } = await supabase
      .from('offices')
      .select('id, name, city, address, phone')
      .eq('id', officeId)
      .single()
    if (findError || !existing) return jsonError('المكتب غير موجود', 404)

    const update: Record<string, unknown> = {}
    if (name) update.name = name
    if (city) update.city = city
    if (address) update.address = address
    if (phone) update.phone = phone
    // manager column may not exist — store in a comment field if needed

    const { data: updated, error } = await supabase
      .from('offices')
      .update(update)
      .eq('id', officeId)
      .select('id, name, city, address, phone')
      .single()

    if (error) {
      console.error('admin/offices PATCH error:', error.message)
      return jsonError('فشل تحديث المكتب', 500)
    }

    try {
      await supabase.from('audit_logs').insert({
        user_id: me.id,
        action: 'office_edit',
        details: `تعديل بيانات مكتب ${updated.name} (${updated.city})`,
      })
    } catch { /* ignore */ }

    return json({ ok: true, office: updated })
  })
}
