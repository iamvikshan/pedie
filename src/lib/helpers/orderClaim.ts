import { createClient } from "@lib/supabase/server"

type ServerClient = Awaited<ReturnType<typeof createClient>>

export type ClaimGuestOrdersResult =
  | { success: true; claimed: number }
  | { success: false; error: string }

export async function claimGuestOrdersForUser(
  supabase: ServerClient,
  userId: string,
  sessionId: string | null,
): Promise<ClaimGuestOrdersResult> {
  if (!sessionId) return { success: true, claimed: 0 }

  const { data, error } = await supabase.rpc("claim_guest_orders", {
    p_user_id: userId,
    p_session_id: sessionId,
  })

  if (error) {
    console.error("Failed to claim guest orders", {
      error: { code: error.code, message: error.message },
      context: { function: "claimGuestOrdersForUser", userId },
    })
    return { success: false, error: "Failed to link your orders." }
  }

  return { success: true, claimed: data }
}
