// Unified application status labels and percentages.
// Per the spec, these are the allowed statuses for the ID card service:
//   draft 0% | pending_review 20% | under_review 40% | approved 60% |
//   ready_for_pickup 80% | completed 100% | rejected 0% |
//   returned_for_correction 10% | cancelled 0%

export type AppStatus =
  | 'draft'
  | 'pending_review'
  | 'under_review'
  | 'approved'
  | 'ready_for_pickup'
  | 'completed'
  | 'rejected'
  | 'returned_for_correction'
  | 'cancelled'
  // Legacy statuses (kept for backward compatibility with old DB rows)
  | 'awaiting_payment_confirmation'
  | 'accepted'
  | 'fingerprint_done'

export const STATUS_PERCENT: Record<string, number> = {
  draft: 0,
  pending_review: 20,
  under_review: 40,
  approved: 60,
  ready_for_pickup: 80,
  completed: 100,
  rejected: 0,
  returned_for_correction: 10,
  cancelled: 0,
  // Legacy
  awaiting_payment_confirmation: 30,
  accepted: 60,
  fingerprint_done: 75,
}

export const STATUS_LABEL: Record<string, string> = {
  draft: 'مسودة',
  pending_review: 'قيد المراجعة',
  under_review: 'تحت المراجعة',
  approved: 'مقبولة',
  ready_for_pickup: 'جاهزة للاستلام',
  completed: 'مكتملة',
  rejected: 'مرفوضة',
  returned_for_correction: 'مرتجعة للتصحيح',
  cancelled: 'ملغاة',
  // Legacy statuses mapped for display
  awaiting_payment_confirmation: 'بانتظار تأكيد الدفع',
  accepted: 'مقبولة',
  fingerprint_done: 'تمت البصمة',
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
export const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  draft: ['pending_review', 'cancelled'],
  pending_review: ['under_review', 'rejected', 'returned_for_correction', 'cancelled'],
  under_review: ['approved', 'rejected', 'returned_for_correction'],
  approved: ['ready_for_pickup', 'completed'],
  ready_for_pickup: ['completed'],
  completed: [],
  rejected: ['pending_review'], // citizen can resubmit after editing
  returned_for_correction: ['pending_review'], // citizen can resubmit after editing
  cancelled: [],
  // Legacy transitions (for old data)
  awaiting_payment_confirmation: ['under_review', 'rejected', 'cancelled'],
  accepted: ['ready_for_pickup', 'completed', 'rejected', 'cancelled'],
  fingerprint_done: ['ready_for_pickup', 'completed'],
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
    case 'start_review':
      return 'under_review'
    case 'approve':
      return 'approved'
    case 'reject':
      return 'rejected'
    case 'ready':
      return 'ready_for_pickup'
    case 'complete':
    case 'issue':
      return 'completed'
    case 'return':
      return 'returned_for_correction'
    case 'confirm_payment':
      return 'awaiting_payment_confirmation'
    case 'cancel':
      return 'cancelled'
    case 'save_draft':
      return 'draft'
    case 'submit_draft':
      return 'pending_review'
    case 'resubmit':
      return 'pending_review'
    // Legacy actions (kept for other services that may still use them)
    case 'accept':
      return 'accepted'
    case 'fingerprint_done':
      return 'fingerprint_done'
    case 'printed':
      return 'completed'
    default:
      return null
  }
}

export function isPaymentConfirmAction(action: string): boolean {
  return action === 'confirm_payment'
}
