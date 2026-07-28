"use server"

import { sendOrderPaymentConfirmation } from "@lib/email/payment-confirmation"
import {
  ownsOrder,
  resolveOrderCaller,
} from "@/lib/helpers/orderOwnership.server"
import { createAdminClient } from "@lib/supabase/admin"
import { publicOrdersRowSchema } from "@schemas/supazod"
type ResendResponse =
  | { success: true }
  | { success: false; error: string; retryAfterSeconds?: number }

// Matches the outbox cadence: one auto-send happens at payment, so the button
// starts in cooldown right on the confirmation page and gates spam thereafter.
const RESEND_COOLDOWN_SECONDS = 60
// Hard cap on customer-triggered resends per order (on top of the per-send
// cooldown) so the button can't be used to send unbounded mail.
const MAX_CUSTOMER_RESENDS = 3

/**
 * Re-sends the consolidated payment receipt for an order the caller owns.
 * Ownership is enforced against the caller's user_id / guest sid, and a DB
 * cooldown (the last dispatch's last_attempt_at) prevents spamming Resend.
 */
export async function resendPaymentReceipt(
  orderId: string,
): Promise<ResendResponse> {
  const parsed = publicOrdersRowSchema.shape.id.safeParse(orderId)
  if (!parsed.success) return { success: false, error: "Invalid order." }

  const caller = await resolveOrderCaller()
  const admin = createAdminClient()

  const { data: order, error } = await admin
    .from("orders")
    .select(
      "id, user_id, sid, contact_email, amount_due_now, payment_method, gateway_transaction_id",
    )
    .eq("id", parsed.data)
    .maybeSingle()

  // Same "not found" for missing and unauthorized, so a guessed id leaks nothing.
  if (error || !order || !ownsOrder(order, caller)) {
    return { success: false, error: "Order not found." }
  }

  if (
    (order.payment_method !== "mpesa" && order.payment_method !== "paypal") ||
    !order.gateway_transaction_id
  ) {
    return {
      success: false,
      error: "No receipt is available for this order yet.",
    }
  }

  const { data: last } = await admin
    .from("notification_log")
    .select("last_attempt_at, resend_count")
    .eq("dedupe_key", `payment_confirmation:${order.id}`)
    .maybeSingle()

  if ((last?.resend_count ?? 0) >= MAX_CUSTOMER_RESENDS) {
    return {
      success: false,
      error:
        "You've reached the resend limit for this order. Reply to this email and we'll help.",
    }
  }

  if (last?.last_attempt_at) {
    const elapsed =
      (Date.now() - new Date(last.last_attempt_at).getTime()) / 1000
    if (elapsed < RESEND_COOLDOWN_SECONDS) {
      return {
        success: false,
        error: "We just sent that — give it a moment before resending.",
        retryAfterSeconds: Math.ceil(RESEND_COOLDOWN_SECONDS - elapsed),
      }
    }
  }

  await sendOrderPaymentConfirmation(
    {
      id: order.id,
      user_id: order.user_id,
      contact_email: order.contact_email,
      amount_due_now: order.amount_due_now,
    },
    {
      method: order.payment_method,
      receiptNumber: order.gateway_transaction_id,
    },
    { force: true },
  )

  return { success: true }
}
