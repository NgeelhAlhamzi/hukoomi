import { supabase } from './supabase'
import { statusLabel, statusPercent, canTransition, type AppStatus } from './status'

// =====================================================================
// Shared server-side helpers for application state changes.
// All admin actions on applications go through changeStatus().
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
    if (error) {
      console.error('notifyUser error:', error.message)
    }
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
 * Steps:
 *   1. Load the application (with service_title + form_data for the audit log).
 *   2. Validate the transition is allowed (canTransition).
 *   3. UPDATE applications SET status, updated_at, notes (reason), form_data.rejectReason.
 *   4. INSERT application_status_history (application_id, status, note only).
 *   5. notifyUser.
 *   6. audit_logs.
 */
export async function changeStatus(
  applicationId: string,
  newStatus: AppStatus,
  note: string | null,
  actorId: string,
): Promise<ChangeStatusResult> {
  // 1) Load current application (including form_data so we can merge rejectReason)
  const { data: app, error: loadErr } = await supabase
    .from('applications')
    .select('id, tracking_number, user_id, status, service_title, notes, form_data')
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
    notes: string | null
    form_data: Record<string, unknown> | null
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

  // 3) Prepare merged form_data with rejectReason
  const existingFormData = (row.form_data && typeof row.form_data === 'object')
    ? row.form_data as Record<string, unknown>
    : {}
  const updatedFormData: Record<string, unknown> = { ...existingFormData }
  // Set rejectReason for rejected/returned statuses; clear it for others
  if (newStatus === 'rejected' || newStatus === 'returned_for_correction') {
    updatedFormData.rejectReason = note || ''
  } else {
    // Clear rejectReason when moving forward
    delete updatedFormData.rejectReason
  }

  // Build the notes string: keep requestType prefix if present, append reason
  let notesValue: string
  const oldNotes = row.notes || ''
  const typeMatch = oldNotes.match(/نوع الطلب:\s*(.+)/)
  const requestTypeStr = typeMatch ? typeMatch[1].trim() : ''
  if (newStatus === 'rejected' || newStatus === 'returned_for_correction') {
    notesValue = `نوع الطلب: ${requestTypeStr || 'جديد'} | السبب: ${note || ''}`
  } else {
    // Keep just the type, drop any old reason
    notesValue = `نوع الطلب: ${requestTypeStr || 'جديد'}`
  }

  // UPDATE applications
  const { error: updateErr } = await supabase
    .from('applications')
    .update({
      status: newStatus,
      updated_at: new Date().toISOString(),
      notes: notesValue,
      form_data: updatedFormData,
    })
    .eq('id', applicationId)
  if (updateErr) {
    console.error('changeStatus UPDATE error:', updateErr.message)
    return { ok: false, error: 'فشل تحديث حالة الطلب', status: 500 }
  }

  // 4) INSERT into application_status_history
  // Table columns: id, application_id, status, note, created_at
  // (NO old_status, NO changed_by — those columns don't exist)
  const historyNote = note || statusLabel(newStatus)
  const { error: histErr } = await supabase.from('application_status_history').insert({
    application_id: applicationId,
    status: newStatus,
    note: historyNote,
  })
  if (histErr) {
    console.error('application_status_history INSERT error:', histErr.message)
    // Attempt to revert the status update
    await supabase
      .from('applications')
      .update({ status: oldStatus, updated_at: new Date().toISOString() })
      .eq('id', applicationId)
    return { ok: false, error: 'فشل تسجيل سجل الحالة: ' + histErr.message, status: 500 }
  }

  // 5) notifyUser — title/body depend on the new status
  const notifMap: Record<string, { title: string; message: string }> = {
    pending_review: { title: 'تم استلام طلبك', message: `طلب ${row.tracking_number} قيد المراجعة.` },
    under_review: { title: 'طلبك تحت المراجعة', message: `طلب ${row.tracking_number} بدأت مراجعته من قبل الموظف المختص.` },
    approved: { title: 'تم قبول طلبك', message: `طلب ${row.tracking_number} تم قبوله. سيتم تجهيزه للاستلام.` },
    rejected: { title: 'تم رفض طلبك', message: `طلب ${row.tracking_number} رفض.${note ? ' السبب: ' + note : ''}` },
    returned_for_correction: { title: 'طلبك مرتجع للتصحيح', message: `طلب ${row.tracking_number} يحتاج تصحيح.${note ? ' السبب: ' + note : ''}` },
    ready_for_pickup: { title: 'طلبك جاهز للاستلام', message: `طلب ${row.tracking_number} جاهز. راجع المكتب للاستلام.` },
    completed: { title: 'تم إكمال الطلب', message: `طلب ${row.tracking_number} اكتمل بنجاح.` },
    cancelled: { title: 'تم إلغاء الطلب', message: `طلب ${row.tracking_number} ألغي.` },
    // Legacy
    accepted: { title: 'تم قبول طلبك', message: `طلب ${row.tracking_number} تم قبوله.` },
    fingerprint_done: { title: 'تمت البصمة', message: `طلب ${row.tracking_number} جاهز للاستلام.` },
    awaiting_payment_confirmation: { title: 'بانتظار تأكيد الدفع', message: `طلب ${row.tracking_number} بانتظار تأكيد الدفع.` },
  }
  const notif = notifMap[newStatus]
  if (notif) {
    await notifyUser(row.user_id, notif.title, notif.message)
  }

  // 6) audit_logs
  await auditLog(actorId, `request_${newStatus}`, `طلب ${row.tracking_number} → ${statusLabel(newStatus)}`)

  return {
    ok: true,
    status: newStatus,
    progress: statusPercent(newStatus),
    label: statusLabel(newStatus),
  }
}
