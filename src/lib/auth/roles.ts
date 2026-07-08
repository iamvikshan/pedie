import type { PublicUserRole } from "@app-types/supazod"

export const STAFF_ROLES: PublicUserRole[] = ["admin", "editor", "support"]

export function isStaffRole(
  role: string | null | undefined,
): role is PublicUserRole {
  return STAFF_ROLES.includes(role as PublicUserRole)
}
