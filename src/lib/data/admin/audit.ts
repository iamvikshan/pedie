// @deprecated - Scheduled for Phase 5 (EverShop 1:1 Port). Do not refactor.
import { createAdminClient } from "@lib/supabase/admin"
import type { Json } from "@app-types/supabase"

/** Fire-and-forget audit log entry for admin actions. Never throws. */
export function logAdminEvent(
  actorId: string,
  action: string,
  entityType: string,
  entityId?: string,
  details?: Record<string, unknown>,
) {
  try {
    const supabase = createAdminClient()
    Promise.resolve(
      supabase.from("admin_log").insert({
        triggered_by: actorId,
        action,
        entity_type: entityType,
        entity_id: entityId ?? null,
        details: (details as unknown as Json) ?? null,
      }),
    )
      .then(({ error }) => {
        if (error) console.error("Audit log failed:", error.message)
      })
      .catch((err: unknown) => {
        console.error(
          "Audit log failed:",
          err instanceof Error ? err.message : err,
        )
      })
  } catch (err) {
    console.error("Audit log failed:", err instanceof Error ? err.message : err)
  }
}
