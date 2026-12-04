import type { AccessControlProvider } from "@refinedev/core"
import { Cause, Effect, Exit, rpcEffect } from "@lib/effect"
import { createClient } from "@lib/supabase/client"

// Which staff permission each Refine action requires. The role→permission matrix
// itself lives in the DB (role_permissions); this only names the permission to
// hand to authorize(), which stays the single source of truth.
const ACTION_PERMISSION: Record<string, string> = {
  list: "read",
  show: "read",
  create: "write",
  edit: "write",
  clone: "write",
  delete: "write",
}

/**
 * UI-level access control: hides/disables actions the caller's role lacks by
 * asking the DB `authorize()` per resource+action. This is a convenience layer —
 * RLS is the real gate. Falls closed on any error.
 */
export const accessControlProvider: AccessControlProvider = {
  can: async ({ resource, action }) => {
    if (!resource) return { can: false }
    // Fail closed: an unmapped action must not silently inherit read access.
    const permissionSuffix = ACTION_PERMISSION[action]
    if (!permissionSuffix) return { can: false }
    const permission = `${resource}.${permissionSuffix}`
    const supabase = createClient()
    const exit = await Effect.runPromiseExit(
      rpcEffect(async () => {
        const { data, error } = await supabase.rpc("authorize", {
          p_permission: permission,
        })
        if (error) throw error
        return data
      }, "authorize"),
    )
    if (Exit.isFailure(exit)) {
      console.error("accessControlProvider: authorize failed", {
        error: Cause.pretty(exit.cause),
        context: { permission },
      })
      return { can: false }
    }
    return { can: exit.value }
  },
}
