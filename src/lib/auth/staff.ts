import { getUser } from "@lib/auth"

/**
 * Server-only staff helpers.
 *
 * Staff identity is the `staff_members` roster (migration 20260725170000),
 * mirrored into the JWT `app_metadata` by the custom access-token hook. We read
 * the claim — never `profiles.role`, which no longer exists. Import from
 * '@lib/auth/staff'; these read cookies via next/headers and must never be
 * imported into a client component.
 */

// Mirror of the public.staff_role enum. Swap to PublicStaffRole from
// @schemas/supazod once types are regenerated against the new schema.
export type StaffRole =
  | "owner"
  | "manager"
  | "ops"
  | "finance"
  | "inspector"
  | "dispatch"
  | "viewer"

/** The caller's active staff role from the JWT, or null when not staff. */
export async function getStaffRole(): Promise<StaffRole | null> {
  const user = await getUser()
  const meta = user?.app_metadata as
    | { staff_role?: string; is_staff?: boolean }
    | undefined
  const isStaff = meta?.is_staff
  if (!meta || isStaff !== true) return null
  return (meta.staff_role as StaffRole | undefined) ?? null
}

/** True when the caller is active staff. */
export async function isStaff(): Promise<boolean> {
  return (await getStaffRole()) !== null
}
