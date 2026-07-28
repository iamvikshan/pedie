import { PAYPAL_ENABLED } from "@/config"
import { getOrderById } from "@/lib/data/orders"
import {
  getOrderCallerKey,
  ownsOrder,
  resolveOrderCaller,
} from "@/lib/helpers/orderOwnership.server"
import { createPayPalOrder, getApprovalUrl } from "@lib/payments/paypal"
import { createRateLimiter } from "@lib/security/rateLimit"
import { createAdminClient } from "@lib/supabase/admin"
import { NextResponse } from "next/server"
import { Effect } from "@/lib/effect"
import { publicOrdersRowSchema } from "@schemas/supazod"

const rateLimiter = createRateLimiter("paypal-create", {
  requests: 5,
  window: "1 m",
})

export async function POST(request: Request) {
  // Killswitch: fail fast before touching the PayPal SDK.
  if (!PAYPAL_ENABLED) {
    return NextResponse.json(
      { error: "PayPal payments are temporarily unavailable." },
      { status: 503 },
    )
  }

  return Effect.runPromise(
    Effect.gen(function* () {
      const caller = yield* Effect.promise(() => resolveOrderCaller())
      const rateLimitKey = getOrderCallerKey(caller)
      if (!rateLimitKey) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
      }

      const { success } = yield* Effect.promise(() =>
        rateLimiter.limit(rateLimitKey),
      )
      if (!success) {
        return NextResponse.json(
          { error: "Too many requests" },
          { status: 429 },
        )
      }

      const json: unknown = yield* Effect.promise(() => request.json())
      const raw =
        typeof json === "object" && json !== null
          ? (json as Record<string, unknown>)
          : null
      const parsedId = publicOrdersRowSchema.shape.id.safeParse(raw?.order_id)
      if (!parsedId.success) {
        return NextResponse.json(
          { error: "order_id is required" },
          { status: 400 },
        )
      }
      const order_id = parsedId.data

      const order = yield* Effect.promise(() => getOrderById(order_id))
      if (!order || !ownsOrder(order, caller)) {
        return NextResponse.json(
          { error: "Order not available" },
          { status: 400 },
        )
      }

      if (order.status !== "payment_due") {
        return NextResponse.json(
          { error: "Order is not in payment_due status" },
          { status: 400 },
        )
      }

      const gatewayAmount = order.gateway_amount

      if (!gatewayAmount || gatewayAmount <= 0) {
        return NextResponse.json(
          { error: "Order deposit amount must be positive" },
          { status: 400 },
        )
      }

      const paypalOrder = yield* Effect.promise(() =>
        createPayPalOrder({
          gatewayAmount,
          orderId: order_id,
        }),
      )

      const approvalUrl = getApprovalUrl(paypalOrder)

      if (!approvalUrl) {
        return NextResponse.json(
          { error: "Failed to get PayPal approval URL" },
          { status: 502 },
        )
      }

      const supabase = createAdminClient()
      const { error: persistenceError } = yield* Effect.promise(() =>
        supabase
          .from("orders")
          .update({
            gateway_transaction_id: paypalOrder.id,
            payment_method: "paypal",
            updated_at: new Date().toISOString(),
          })
          .eq("id", order_id),
      )
      if (persistenceError) {
        console.error("PayPal order state persistence failed", {
          error: {
            code: persistenceError.code,
            message: persistenceError.message,
          },
          context: { function: "POST", orderId: order_id },
        })
        return NextResponse.json(
          { error: "Failed to save PayPal order" },
          { status: 500 },
        )
      }

      return NextResponse.json({
        paypal_order_id: paypalOrder.id,
        approval_url: approvalUrl,
        status: paypalOrder.status,
      })
    }).pipe(
      Effect.catchAllDefect(error => {
        const errorName = error instanceof Error ? error.name : "UnknownError"
        console.error("PayPal create error:", { errorType: errorName })
        return Effect.succeed(
          NextResponse.json(
            { error: "Failed to create PayPal order" },
            { status: 500 },
          ),
        )
      }),
    ),
  )
}
