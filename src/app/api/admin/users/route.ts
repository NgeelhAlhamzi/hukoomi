import { NextRequest } from 'next/server'
import { supabase } from '@/lib/supabase'
import bcrypt from 'bcryptjs'
import { getCurrentUser } from '@/lib/auth'
import { json, jsonError, handleApiError } from '@/lib/api'
import { canonicalRole } from '@/lib/role-routing'

export const runtime = 'nodejs'

// Hash a password using crypt() via RPC, with bcrypt fallback
async function hashPwd(plain: string): Promise<string> {
  try {
    const { data: rpcHash } = await supabase.rpc('hash_password', { plain_password: plain })
    if (rpcHash) return rpcHash as string
  } catch { /* fall through */ }
  return bcrypt.hashSync(plain, 10)
}

export async function GET() {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)

    const { data, error } = await supabase
      .from('users')
      .select('id, full_name, phone, email, username, role, is_active, created_at')
      .order('created_at', { ascending: false })

    if (error) {
      console.error('admin/users GET error:', error.message)
      return jsonError('فشل تحميل المستخدمين', 500)
    }

    const users = (data || []).map((u: Record<string, unknown>) => ({
      id: u.id,
      name: u.full_name,
      username: u.username,
      phone: u.phone,
      email: u.email,
      idNumber: null,
      city: 'المكلا',
      role: u.role,
      status: u.is_active === false ? 'suspended' : 'active',
      notificationsEnabled: true,
      createdAt: u.created_at ? new Date(u.created_at as string).toISOString() : new Date().toISOString(),
      passwordDisplay: 'محمية بالهاش',
    }))

    return json({ users })
  })
}

export async function POST(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { name, username, email, phone, role, city, password } = body as {
      name?: string; username?: string; email?: string; phone?: string; role?: string; city?: string; password?: string
    }
    if (!name || !phone || !role || !password) return jsonError('الاسم، الجوال، الدور، وكلمة المرور مطلوبة')
    // Accept both canonical and short role names
    const validRoles = ['admin_passport', 'passport', 'admin_idcard', 'idcard', 'admin_traffic', 'traffic', 'admin_business', 'business']
    if (!validRoles.includes(role)) return jsonError('نوع الأدمن غير صحيح')
    if (password.length < 8 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
      return jsonError('كلمة المرور: 8 أحرف على الأقل، حرف كبير، رقم')
    }

    // Check phone uniqueness
    const { data: existing } = await supabase
      .from('users')
      .select('id')
      .eq('phone', phone.trim())
      .limit(1)
    if (existing && existing.length > 0) return jsonError('هذا الرقم مسجل مسبقاً', 409)

    // Check username uniqueness (if provided)
    const finalUsername = (username || phone).trim()
    if (username) {
      const { data: existingU } = await supabase
        .from('users')
        .select('id')
        .eq('username', finalUsername)
        .limit(1)
      if (existingU && existingU.length > 0) return jsonError('اسم المستخدم مسجل مسبقاً', 409)
    }

    const hash = await hashPwd(password)
    const fallbackEmail = email?.trim() || `${phone.trim()}@hukoomi.ye`

    const { data: newUser, error: insertError } = await supabase
      .from('users')
      .insert({
        full_name: name.trim(),
        phone: phone.trim(),
        email: fallbackEmail,
        username: finalUsername,
        password_hash: hash,
        role,
        is_active: true,
      })
      .select('id, full_name, phone, email, username, role')
      .single()

    if (insertError || !newUser) {
      console.error('admin/users POST error:', insertError?.message)
      return jsonError('فشل إنشاء المستخدم', 500)
    }

    try {
      await supabase.from('audit_logs').insert({
        user_id: me.id,
        action: 'user_create',
        details: `إنشاء موظف ${role} - ${newUser.full_name}`,
      })
    } catch { /* ignore */ }

    return json({ ok: true, user: newUser })
  })
}

export async function PATCH(req: NextRequest) {
  return handleApiError(async () => {
    const me = await getCurrentUser()
    if (!me || canonicalRole(me.role) !== 'admin_general') return jsonError('غير مصرح', 401)
    const body = await req.json()
    const { userId, action, newPassword, name, phone, email, city, role } = body as {
      userId?: string; action?: string; newPassword?: string
      name?: string; phone?: string; email?: string; city?: string; role?: string
    }
    if (!userId || !action) return jsonError('حدد المستخدم والإجراء')

    const { data: u, error: findError } = await supabase
      .from('users')
      .select('id, full_name, role, username')
      .eq('id', userId)
      .single()
    if (findError || !u) return jsonError('المستخدم غير موجود', 404)

    // Don't allow editing super_admin/admin_general except for password change
    if (u.role === 'super_admin' && action !== 'change_password') {
      return jsonError('لا يمكن تعديل المدير العام', 403)
    }

    if (action === 'suspend') {
      const { error } = await supabase.from('users').update({ is_active: false }).eq('id', userId)
      if (error) return jsonError('فشل إيقاف الحساب', 500)
      try { await supabase.from('audit_logs').insert({ user_id: me.id, action: 'user_suspend', details: `إيقاف ${u.full_name}` }) } catch { /* ignore */ }
    } else if (action === 'activate') {
      const { error } = await supabase.from('users').update({ is_active: true }).eq('id', userId)
      if (error) return jsonError('فشل تفعيل الحساب', 500)
      try { await supabase.from('audit_logs').insert({ user_id: me.id, action: 'user_activate', details: `تفعيل ${u.full_name}` }) } catch { /* ignore */ }
    } else if (action === 'delete') {
      const { error } = await supabase.from('users').delete().eq('id', userId)
      if (error) return jsonError('فشل حذف الحساب', 500)
      try { await supabase.from('audit_logs').insert({ user_id: me.id, action: 'user_delete', details: `حذف ${u.full_name}` }) } catch { /* ignore */ }
    } else if (action === 'change_password') {
      if (!newPassword) return jsonError('أدخل كلمة المرور الجديدة')
      if (newPassword.length < 8 || !/[A-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
        return jsonError('كلمة المرور: 8 أحرف على الأقل، حرف كبير، رقم')
      }
      const hash = await hashPwd(newPassword)
      const { error } = await supabase.from('users').update({ password_hash: hash }).eq('id', userId)
      if (error) return jsonError('فشل تحديث كلمة المرور', 500)
      try { await supabase.from('audit_logs').insert({ user_id: me.id, action: 'password_change_admin', details: `تغيير كلمة مرور ${u.full_name} (${u.username})` }) } catch { /* ignore */ }
    } else if (action === 'edit') {
      const update: Record<string, unknown> = {}
      if (name) update.full_name = name
      if (phone) update.phone = phone
      if (email) update.email = email
      if (role) update.role = role
      const { error } = await supabase.from('users').update(update).eq('id', userId)
      if (error) return jsonError('فشل تحديث البيانات', 500)
      try { await supabase.from('audit_logs').insert({ user_id: me.id, action: 'user_edit', details: `تعديل ${name || u.full_name}` }) } catch { /* ignore */ }
    } else {
      return jsonError('إجراء غير معروف')
    }
    return json({ ok: true })
  })
}
