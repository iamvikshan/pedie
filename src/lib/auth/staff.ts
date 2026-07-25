import { rpcEffect, runSafe } from "@lib/effect"
import { createClient } from "@lib/supabase/server"
import type { PublicStaffRole } from "@schemas/supazod"

/**
 * Server-only staff authorization. The staff_members roster is the source of
 * truth, read at request time via current_staff_role(), so deactivating a row
 * takes effect immediately (instant revoke) — unlike a JWT claim, which lingers
 * until the token refreshes. Use for every real authorization decision (route
 * gates, privileged server actions).
 *
 * Import from '@lib/auth/staff'; reads cookies, so never import into a client
 * component.
 */
export async function getActiveStaffRole(): Promise<PublicStaffRole | null> {
  const supabase = await createClient()
  const result = await runSafe(
    rpcEffect(async () => {
      const { data, error } = await supabase.rpc("current_staff_role")
      if (error) throw error
      return data
    }, "current_staff_role"),
  )
  if (!result.ok) {
    console.error("getActiveStaffRole: current_staff_role RPC failed", {
      error: result.error,
    })
    return null
  }
  return result.data
}
