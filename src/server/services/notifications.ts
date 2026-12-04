import {
  BadRequestError,
  Effect,
  GatewayError,
  NotFoundError,
  RateLimitError,
  SupabaseQueryError,
} from "@lib/effect"
import { sendOrderPaymentConfirmation } from "@lib/email/payment-confirmation"
import { createAdminClient } from "@lib/supabase/admin"
import { ownsOrder, resolveOrderCaller } from "./orders"

const RESEND_COOLDOWN_SECONDS = 60
const MAX_CUSTOMER_RESENDS = 3

export function resendPaymentReceiptEffect(
  orderId: string,
): Effect.Effect<
  { success: true },
  | BadRequestError
  | GatewayError
  | NotFoundError
  | RateLimitError
  | SupabaseQueryError
> {
  return Effect.gen(function* () {
    const caller = yield* Effect.tryPromise({
      try: () => resolveOrderCaller(),
      catch: err =>
        new SupabaseQueryError({
          table: "session",
          code: "CALLER_ERROR",
          message: String(err),
        }),
    })

    const admin = createAdminClient()
    const { data: order, error } = yield* Effect.tryPromise({
      try: () =>
        admin
          .from("orders")
          .select(
            "id, user_id, sid, contact_email, amount_due_now, payment_method, gateway_transaction_id",
          )
          .eq("id", orderId)
          .maybeSingle(),
      catch: err =>
        new SupabaseQueryError({
          table: "orders",
          code: "UNKNOWN",
          message: String(err),
        }),
    })

    if (error || !order || !ownsOrder(order, caller)) {
      return yield* Effect.fail(
        new NotFoundError({ resource: "Order", identifier: orderId }),
      )
    }

    const paymentMethod = order.payment_method
    const receiptNumber = order.gateway_transaction_id
    if (
      (paymentMethod !== "mpesa" && paymentMethod !== "paypal") ||
      !receiptNumber
    ) {
      return yield* Effect.fail(
        new BadRequestError({
          message: "No receipt is available for this order yet.",
        }),
      )
    }

    const { data: last } = yield* Effect.tryPromise({
      try: () =>
        admin
          .from("notification_log")
          .select("last_attempt_at, resend_count")
          .eq("dedupe_key", `payment_confirmation:${order.id}`)
          .maybeSingle(),
      catch: err =>
        new SupabaseQueryError({
          table: "notification_log",
          code: "UNKNOWN",
          message: String(err),
        }),
    })

    if ((last?.resend_count ?? 0) >= MAX_CUSTOMER_RESENDS) {
      return yield* Effect.fail(
        new RateLimitError({
          message:
            "You've reached the resend limit for this order. Reply to this email and we'll help.",
        }),
      )
    }

    if (last?.last_attempt_at) {
      const elapsed =
        (Date.now() - new Date(last.last_attempt_at).getTime()) / 1000
      if (elapsed < RESEND_COOLDOWN_SECONDS) {
        return yield* Effect.fail(
          new RateLimitError({
            message: "We just sent that — give it a moment before resending.",
            retryAfterSeconds: Math.max(
              1,
              Math.ceil(RESEND_COOLDOWN_SECONDS - elapsed),
            ),
          }),
        )
      }
    }

    yield* Effect.tryPromise({
      try: () =>
        sendOrderPaymentConfirmation(
          {
            id: order.id,
            user_id: order.user_id,
            contact_email: order.contact_email,
            amount_due_now: order.amount_due_now,
          },
          {
            method: paymentMethod,
            receiptNumber,
          },
          { force: true },
        ),
      catch: err =>
        new GatewayError({
          gateway: "resend",
          message:
            err instanceof Error ? err.message : "Failed to resend receipt",
        }),
    })

    return { success: true as const }
  })
}
