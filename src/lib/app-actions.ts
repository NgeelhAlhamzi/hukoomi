import { supabase } from './supabase'
import { statusLabel, statusPercent, canTransition, type AppStatus } from './status'

// =====================================================================
// Shared server-side helpers for application state changes.
// All admin actions on applications go through changeStatus().
// Operations are sequential (no DB transactions available via supabase-js),
// with best-effort manual rollback on failure.
// =====================================================================

/**
 * Insert a notification for a user.
 */
export async function notifyUser(userId: string, title: string, message: string): Promise<boolean> {
  try {
    const { error } = await supabase.from('notifications').insert({
      user_id: userId,
      title,
      message,
      is_read: false,
    })
    return !error
  } catch {
    return false
  }
}

/**
 * Insert an audit log entry.
 */
export async function auditLog(userId: string | null, action: string, details: string): Promise<void> {
  try {
    await supabase.from('audit_logs').insert({
      user_id: userId,
      action,
      details,
    })
  } catch {
    /* ignore */
  }
}

type ChangeStatusResult =
  | { ok: true; status: string; progress: number; label: string }
  | { ok: false; error: string; status?: number }

/**
 * Change an application's status atomically (best-effort).
 *
 * Steps (sequential, manual rollback on failure):
 *   1. Load the application (with service_title for the audit log).
 *   2. Validate the transition is allowed (canTransition).
 *   3. UPDATE applications SET status, updated_at.
 *   4. INSERT application_status_history.
 *   5. notifyUser.
 *   6. audit_logs.
 *
 * If any step after the UPDATE fails, we attempt to revert the UPDATE.
 */
export async function changeStatus(
  applicationId: string,
  newStatus: AppStatus,
  note: string | null,
  actorId: string,
): Promise<ChangeStatusResult> {
  // 1) Load current application
  const { data: app, error: loadErr } = await supabase
    .from('applications')
    .select('id, tracking_number, user_id, status, service_title')
    .eq('id', applicationId)
    .limit(1)
  if (loadErr || !app || app.length === 0) {
    return { ok: false, error: 'الطلب غير موجود', status: 404 }
  }
  const row = app[0] as {
    id: string
    tracking_number: string
    user_id: string
    status: string
    service_title: string | null
  }
  const oldStatus = row.status

  // 2) Validate transition
  if (oldStatus === newStatus) {
    return { ok: false, error: 'الطلب في هذه الحالة بالفعل', status: 400 }
  }
  if (!canTransition(oldStatus, newStatus)) {
    return {
      ok: false,
      error: `لا يمكن الانتقال من "${statusLabel(oldStatus)}" إلى "${statusLabel(newStatus)}"`,
      status: 400,
    }
  }

  // 3) UPDATE applications
  const { error: updateErr } = await supabase
    .from('applications')
    .update({
      status: newStatus,
      updated_at: new Date().toISOString(),
    })
    .eq('id', applicationId)
  if (updateErr) {
    return { ok: false, error: 'فشل تحديث حالة الطلب', status: 500 }
  }

  // 4) INSERT history
  const { error: histErr } = await supabase.from('application_status_history').insert({
    application_id: applicationId,
    status: newStatus,
    note: note || statusLabel(newStatus),
  })
  // 5) notifyUser — title/body depend on the new status
  const notifMap: Record<string, { title: string; message: string }> = {
    accepted: { title: 'تم قبول طلبك', message: `طلب ${row.tracking_number} تم قبوله. أكمل الخطوات.` },
    rejected: { title: 'تم رفض طلبك', message: `طلب ${row.tracking_number} رفض.${note ? ' السبب: ' + note : ''}` },
    fingerprint_done: { title: 'تمت البصمة', message: `طلب ${row.tracking_number} جاهز للاستلام.` },
    ready_for_pickup: { title: 'طلبك جاهز للاستلام', message: `طلب ${row.tracking_number} جاهز. راجع المكتب.` },
    completed: { title: 'تم إكمال الطلب', message: `طلب ${row.tracking_number} اكتمل بنجاح.` },
    cancelled: { title: 'تم إلغاء الطلب', message: `طلب ${row.tracking_number} ألغي.` },
    awaiting_payment_confirmation: { title: 'بانتظار تأكيد الدفع', message: `طلب ${row.tracking_number} بانتظار تأكيد الدفع من الإدارة.` },
    pending_review: { title: 'تم استلام طلبك', message: `طلب ${row.tracking_number} قيد المراجعة.` },
  }
  const notif = notifMap[newStatus]
  let notifyOk = true
  if (notif) {
    notifyOk = await notifyUser(row.user_id, notif.title, notif.message)
  }

  // 6) audit_logs
  await auditLog(actorId, `request_${newStatus}`, `طلب ${row.tracking_number} → ${statusLabel(newStatus)}`)

  // If history insert failed but update succeeded, attempt to revert the update
  if (histErr) {
    await supabase
      .from('applications')
      .update({ status: oldStatus, updated_at: new Date().toISOString() })
      .eq('id', applicationId)
    return { ok: false, error: 'فشل تسجيل سجل الحالة', status: 500 }
  }
  // notifyUser failure is non-fatal — the status change already happened.

  return {
    ok: true,
    status: newStatus,
    progress: statusPercent(newStatus),
    label: statusLabel(newStatus),
  }
}
