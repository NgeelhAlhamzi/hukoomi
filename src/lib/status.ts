// Unified application status labels and percentages.
// ID card service workflow:
//   draft 0% | pending_review 25% | under_review 50% | needs_correction 50% |
//   approved 100% | completed 100% | rejected 100% | cancelled 0%
//
// approved = accepted and ready for pickup (100%)
// completed = delivered (100%, only after admin clicks "تم التسليم")
// rejected = rejected (100%, shows reason)
// needs_correction = needs correction (50%, shows reason)

export type AppStatus =
  | 'draft'
  | 'pending_review'
  | 'under_review'
  | 'needs_correction'
  | 'approved'
  | 'ready_for_pickup'
  | 'completed'
  | 'rejected'
  | 'cancelled'
  // Legacy statuses
  | 'awaiting_payment_confirmation'
  | 'accepted'
  | 'fingerprint_done'
  | 'returned_for_correction'

export const STATUS_PERCENT: Record<string, number> = {
  draft: 0,
  pending_review: 25,
  under_review: 50,
  needs_correction: 50,
  approved: 100,
  ready_for_pickup: 100,
  completed: 100,
  rejected: 100,
  returned_for_correction: 50, // legacy alias
  cancelled: 0,
  // Legacy
  awaiting_payment_confirmation: 30,
  accepted: 100,
  fingerprint_done: 75,
}

export const STATUS_LABEL: Record<string, string> = {
  draft: 'مسودة',
  pending_review: 'قيد المراجعة',
  under_review: 'تحت المراجعة',
  needs_correction: 'يطلب تعديل',
  approved: 'مقبولة - جاهزة للاستلام',
  ready_for_pickup: 'مقبولة - جاهزة للاستلام',
  completed: 'مكتملة - تم التسليم',
  rejected: 'مرفوضة',
  returned_for_correction: 'يطلب تعديل', // legacy alias
  cancelled: 'ملغاة',
  // Legacy statuses mapped for display
  awaiting_payment_confirmation: 'بانتظار تأكيد الدفع',
  accepted: 'مقبولة - جاهزة للاستلام',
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

// Allowed status transitions.
export const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  draft: ['pending_review', 'cancelled'],
  pending_review: ['under_review', 'rejected', 'needs_correction', 'cancelled'],
  under_review: ['approved', 'rejected', 'needs_correction'],
  needs_correction: ['pending_review'], // citizen can resubmit after editing
  approved: ['completed', 'rejected'],
  ready_for_pickup: ['completed'],
  completed: [],
  rejected: ['pending_review'], // citizen can resubmit after editing
  cancelled: [],
  // Legacy transitions
  returned_for_correction: ['pending_review'],
  awaiting_payment_confirmation: ['under_review', 'rejected', 'cancelled'],
  accepted: ['completed', 'rejected', 'cancelled'],
  fingerprint_done: ['ready_for_pickup', 'completed'],
}

export function canTransition(from: string, to: string): boolean {
  if (from === to) return false
  const allowed = ALLOWED_TRANSITIONS[from]
  if (!allowed) return false
  return allowed.includes(to)
}

// Map an admin action verb to the target status.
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
      return 'needs_correction'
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
    // Legacy actions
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
