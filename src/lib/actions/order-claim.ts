"use server"

import { claimGuestOrdersForUser } from "@/lib/helpers/orderClaim"
import { clearSessionId, getSessionId } from "@lib/session"
import { createClient } from "@lib/supabase/server"
import { revalidatePath } from "next/cache"

type ClaimGuestOrdersResponse =
  | { success: true }
  | { success: false; error: string }

export async function claimGuestOrders(): Promise<ClaimGuestOrdersResponse> {
  try {
    const supabase = await createClient()
    const [userResult, sessionId] = await Promise.all([
      supabase.auth.getUser(),
      getSessionId(),
    ])
    const user = userResult.data.user

    if (!user) {
      return { success: false, error: "You must be signed in." }
    }

    const claimResult = await claimGuestOrdersForUser(
      supabase,
      user.id,
      sessionId,
    )
    if (!claimResult.success) {
      return claimResult
    }

    if (sessionId) await clearSessionId()
    revalidatePath("/", "layout")
    return { success: true }
  } catch (error) {
    console.error("Unexpected error in claimGuestOrders", {
      error,
      context: { function: "claimGuestOrders" },
    })
    return { success: false, error: "An unexpected error occurred." }
  }
}
