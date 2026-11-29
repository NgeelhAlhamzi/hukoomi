import type { SafeUserDTO } from '@/lib/types'

/**
 * Map a user role to the dashboard URL they should land on.
 * Used by both the server (page.tsx redirect) and the client (post-login redirect).
 */
export function roleToDashboardUrl(role: string): string {
  const r = (role || '').toLowerCase()
  if (r === 'super_admin' || r === 'admin_general') return '/admin'
  if (r === 'admin_passport' || r === 'passport') return '/dashboard/passport'
  if (r === 'admin_idcard' || r === 'idcard') return '/dashboard/idcard'
  if (r === 'admin_traffic' || r === 'traffic') return '/dashboard/traffic'
  if (r === 'admin_business' || r === 'business') return '/dashboard/business'
  if (r === 'tax_admin') return '/dashboard/tax'
  // default: citizen
  return '/dashboard/citizen'
}

/**
 * Returns true if the given role is an admin/employee role (not a citizen).
 */
export function isAdminRole(role: string): boolean {
  const r = (role || '').toLowerCase()
  return (
    r === 'super_admin' ||
    r === 'admin_general' ||
    r === 'admin_passport' ||
    r === 'passport' ||
    r === 'admin_idcard' ||
    r === 'idcard' ||
    r === 'admin_traffic' ||
    r === 'traffic' ||
    r === 'admin_business' ||
    r === 'business' ||
    r === 'tax_admin'
  )
}

/**
 * Coerce a role to its canonical admin_* form (or 'citizen').
 * e.g. 'passport' -> 'admin_passport', 'super_admin' -> 'admin_general'.
 */
export function canonicalRole(role: string): string {
  const r = (role || '').toLowerCase()
  if (r === 'super_admin' || r === 'admin_general') return 'admin_general'
  if (r === 'admin_passport' || r === 'passport') return 'admin_passport'
  if (r === 'admin_idcard' || r === 'idcard') return 'admin_idcard'
  if (r === 'admin_traffic' || r === 'traffic') return 'admin_traffic'
  if (r === 'admin_business' || r === 'business') return 'admin_business'
  if (r === 'tax_admin') return 'tax_admin'
  return 'citizen'
}

/**
 * Convert a SafeUserDTO (from cookie-based session) to the simpler shape
 * expected by CitizenApp's `user` prop.
 */
export function toCitizenUserProp(user: SafeUserDTO) {
  return {
    id: user.id,
    name: user.name,
    phone: user.phone,
    role: user.role,
    city: user.city,
  }
}
