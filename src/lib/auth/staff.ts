import type { PublicStaffRole } from "@schemas/supazod"
import { getUser } from "@lib/auth"
import { createClient } from "@lib/supabase/server"

/**
 * Server-only staff helpers.
 *
 * Two tiers, by design:
 *  - JWT tier (`getStaffRole` / `isStaff`) reads the `staff_role` claim the
 *    access-token hook mirrored into `app_metadata`. Cheap, no DB round-trip —
 *    use it for the coarse edge gate (proxy) and UI hints. It reflects the
 *    last-issued token, so it can be up to one token lifetime stale.
 *  - Roster tier (`getActiveStaffRole` / `isActiveStaff`) consults the
 *    `staff_members` roster at request time via `current_staff_role()`. This is
 *    authoritative and honours instant revocation (deactivating a row takes
 *    effect immediately) — use it for privileged server actions and any
 *    real authorization decision.
 *
 * Import from '@lib/auth/staff'; these read cookies and must never be imported
 * into a client component.
 */

export type StaffRole = PublicStaffRole

/** The caller's staff role from the JWT claim, or null. Coarse — may be stale. */
export async function getStaffRole(): Promise<StaffRole | null> {
  const user = await getUser()
  const meta = user?.app_metadata as
    | { staff_role?: string; is_staff?: boolean }
    | undefined
  const isStaff = meta?.is_staff
  if (!meta || isStaff !== true) return null
  return (meta.staff_role as StaffRole | undefined) ?? null
}

/** True when the JWT claims active staff. Coarse — may be stale. */
export async function isStaff(): Promise<boolean> {
  return (await getStaffRole()) !== null
}

/**
 * The caller's active staff role from the roster (authoritative; instant
 * revoke). Null when the caller is not currently active staff.
 */
export async function getActiveStaffRole(): Promise<StaffRole | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc("current_staff_role")
  if (error) {
    console.error("current_staff_role RPC failed:", error.message)
    return null
  }
  return data ?? null
}

/** True when the roster shows the caller as active staff. Use for authorization. */
export async function isActiveStaff(): Promise<boolean> {
  return (await getActiveStaffRole()) !== null
}
