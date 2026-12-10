import { useApp } from '@/app/AppProvider'
import { ADMIN_ROLES, STAFF_ROLES } from '@/lib/contracts'

/**
 * UI-level permission hints. Use them to hide or disable controls.
 * They are NOT security: Supabase RLS enforces the real rules on the server.
 */
export function usePermissions() {
  const { role } = useApp()
  return {
    role,
    isAdmin: ADMIN_ROLES.includes(role),
    isStaff: STAFF_ROLES.includes(role),
    can: (roles) => roles.includes(role),
  }
}
