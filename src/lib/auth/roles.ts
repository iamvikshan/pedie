import type { Database } from '@app-types/database'

export type UserRole = Database['public']['Enums']['user_role']

export const STAFF_ROLES: UserRole[] = ['admin', 'editor', 'support']

export function isStaffRole(role: string | null | undefined): role is UserRole {
  return STAFF_ROLES.includes(role as UserRole)
}
