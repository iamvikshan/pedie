import type { UserRole } from "@app-types/crm"

export type { UserRole }

export const STAFF_ROLES: UserRole[] = ["admin", "editor", "support"]

export function isStaffRole(role: string | null | undefined): role is UserRole {
  return STAFF_ROLES.includes(role as UserRole)
}
