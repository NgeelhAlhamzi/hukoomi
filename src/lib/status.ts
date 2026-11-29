// Unified application status labels and percentages.
// Per the spec, these are the ONLY allowed statuses:
//   draft 0% | pending_review 20% | awaiting_payment_confirmation 30% |
//   accepted 50% | fingerprint_done 75% | ready_for_pickup 90% |
//   completed 100% | rejected | cancelled

export type AppStatus =
  | 'draft'
  | 'pending_review'
  | 'awaiting_payment_confirmation'
  | 'accepted'
  | 'fingerprint_done'
  | 'ready_for_pickup'
  | 'completed'
  | 'rejected'
  | 'cancelled'

export const STATUS_PERCENT: Record<string, number> = {
  draft: 0,
  pending_review: 20,
  awaiting_payment_confirmation: 30,
  accepted: 50,
  fingerprint_done: 75,
  ready_for_pickup: 90,
  completed: 100,
  rejected: 0,
  cancelled: 0,
}

export const STATUS_LABEL: Record<string, string> = {
  draft: 'مسودة',
  pending_review: 'قيد المراجعة',
  awaiting_payment_confirmation: 'بانتظار تأكيد الدفع',
  accepted: 'مقبول',
  fingerprint_done: 'تمت البصمة',
  ready_for_pickup: 'جاهز للاستلام',
  completed: 'تم',
  rejected: 'مرفوض',
  cancelled: 'ملغى',
  // Legacy statuses that may still exist in the DB — mapped for display only
  pending: 'قيد المراجعة',
  reviewing: 'قيد المراجعة',
  pending_payment_confirm: 'بانتظار تأكيد الدفع',
  pending_fingerprint: 'تمت البصمة',
}

export function statusPercent(status: string | null | undefined): number {
  if (!status) return 0
  return STATUS_PERCENT[status] ?? 0
}

export function statusLabel(status: string | null | undefined): string {
  if (!status) return 'قيد المراجعة'
  return STATUS_LABEL[status] ?? 'قيد المراجعة'
}

// Allowed status transitions. The server refuses to jump out of order.
// Each key maps to the set of statuses that may follow it.
export const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  draft: ['pending_review', 'cancelled'],
  pending_review: ['accepted', 'rejected', 'cancelled', 'awaiting_payment_confirmation'],
  awaiting_payment_confirmation: ['accepted', 'rejected', 'cancelled'],
  accepted: ['fingerprint_done', 'ready_for_pickup', 'completed', 'rejected', 'cancelled'],
  fingerprint_done: ['ready_for_pickup', 'completed'],
  ready_for_pickup: ['completed'],
  completed: [],
  rejected: [],
  cancelled: [],
}

export function canTransition(from: string, to: string): boolean {
  if (from === to) return false
  const allowed = ALLOWED_TRANSITIONS[from]
  if (!allowed) return false
  return allowed.includes(to)
}

// Map an admin action verb to the target status. Returns null if unknown.
export function actionToStatus(action: string): string | null {
  switch (action) {
    case 'submit':
    case 'accept':
      return 'accepted'
    case 'reject':
      return 'rejected'
    case 'fingerprint_done':
      return 'fingerprint_done'
    case 'ready':
      return 'ready_for_pickup'
    case 'printed':
    case 'complete':
    case 'issue':
      return 'completed'
    case 'confirm_payment':
      return 'awaiting_payment_confirmation' // payment confirmed -> still needs review
    case 'cancel':
      return 'cancelled'
    case 'save_draft':
      return 'draft'
    case 'submit_draft':
      return 'pending_review'
    default:
      return null
  }
}

// Note: confirm_payment is special — it sets the payment as confirmed but
// the application goes to 'accepted' (admin reviewed the payment). We handle
// it in the route to also flip payments.status = 'paid'.
export function isPaymentConfirmAction(action: string): boolean {
  return action === 'confirm_payment'
}
