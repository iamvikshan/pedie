import {
  BadRequestError,
  Effect,
  GatewayError,
  NotFoundError,
  RateLimitError,
  SupabaseQueryError,
  UnauthorizedError,
} from "@lib/effect"
import { sendOrderPaymentConfirmation } from "@lib/email/payment-confirmation"
import { createAdminClient } from "@lib/supabase/admin"
import { ownsOrder, resolveOrderCaller } from "./orders"

const RESEND_COOLDOWN_MS = 60_000
const MAX_CUSTOMER_RESENDS = 3

function fetchOrderForReceipt(orderId: string) {
  const admin = createAdminClient()
  return Effect.tryPromise({
    try: async () => {
      const { data: order, error } = await admin
        .from("orders")
        .select(
          "id, user_id, sid, contact_email, amount_due_now, settled_attempt_id",
        )
        .eq("id", orderId)
        .maybeSingle()

      if (error || !order) return null

      const attempt = order.settled_attempt_id
        ? (
            await admin
              .from("payment_attempts")
              .select("method, receipt_number, gateway_tx_id")
              .eq("id", order.settled_attempt_id)
              .maybeSingle()
          ).data
        : null

      return { order, attempt }
    },
    catch: err =>
      new SupabaseQueryError({
        table: "orders",
        code: "UNKNOWN",
        message: String(err),
      }),
  })
}

function enforceResendRateLimitEffect(orderId: string) {
  const admin = createAdminClient()
  return Effect.tryPromise({
    try: () =>
      admin
        .from("notification_log")
        .select("last_attempt_at, resend_count")
        .eq("dedupe_key", `payment_confirmation:${orderId}`)
        .maybeSingle(),
    catch: err =>
      new SupabaseQueryError({
        table: "notification_log",
        code: "UNKNOWN",
        message: String(err),
      }),
  }).pipe(
    Effect.flatMap(({ data: last }) => {
      if ((last?.resend_count ?? 0) >= MAX_CUSTOMER_RESENDS) {
        return Effect.fail(
          new RateLimitError({
            message:
              "Maximum receipt resends reached. Please contact support if you still haven't received it.",
          }),
        )
      }
      if (last?.last_attempt_at) {
        const elapsed = Date.now() - new Date(last.last_attempt_at).getTime()
        if (elapsed < RESEND_COOLDOWN_MS) {
          const retryAfterSeconds = Math.ceil(
            (RESEND_COOLDOWN_MS - elapsed) / 1000,
          )
          return Effect.fail(
            new RateLimitError({
              message: `Please wait ${retryAfterSeconds}s before requesting another receipt.`,
              retryAfterSeconds,
            }),
          )
        }
      }
      return Effect.void
    }),
  )
}

export function resendPaymentReceiptEffect(
  orderId: string,
): Effect.Effect<
  { success: true },
  | BadRequestError
  | GatewayError
  | NotFoundError
  | RateLimitError
  | SupabaseQueryError
  | UnauthorizedError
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

    if (!caller.userId && !caller.sessionId) {
      return yield* Effect.fail(
        new UnauthorizedError({ message: "Unauthorized" }),
      )
    }

    const record = yield* fetchOrderForReceipt(orderId)
    if (!record || !ownsOrder(record.order, caller)) {
      return yield* Effect.fail(
        new NotFoundError({ resource: "Order", identifier: orderId }),
      )
    }

    const { order, attempt } = record
    const paymentMethod = attempt?.method
    const receiptNumber = attempt?.receipt_number ?? attempt?.gateway_tx_id
    if (!paymentMethod || !receiptNumber) {
      return yield* Effect.fail(
        new BadRequestError({
          message: "No receipt is available for this order yet.",
        }),
      )
    }

    yield* enforceResendRateLimitEffect(order.id)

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
