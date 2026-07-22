import { getOrderById } from "@/lib/data/orders"
import { getUser } from "@/lib/auth"
import { getSessionId } from "@/lib/session"
import { PAYPAL_ENABLED } from "@/config"
import { createPayPalOrder, getApprovalUrl } from "@lib/payments/paypal"
import { createRateLimiter } from "@lib/security/rateLimit"
import { NextResponse } from "next/server"
import { Effect } from "@/lib/effect"
import { z, publicOrdersRowSchema } from "@schemas/supazod"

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
      // Guest-friendly auth: identity is (user OR session id) — same pattern the
      // checkout page's resolveAndVerifyOrder uses. DB enforces that every order
      // has one owner via CHECK (user_id IS NOT NULL OR sid IS NOT NULL).
      const user = yield* Effect.promise(() => getUser())
      const sid = user ? null : yield* Effect.promise(() => getSessionId())
      if (!user && !sid) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
      }
      const rateLimitKey = user?.id ?? sid!

      const { success } = yield* Effect.promise(() =>
        rateLimiter.limit(rateLimitKey),
      )
      if (!success) {
        return NextResponse.json(
          { error: "Too many requests" },
          { status: 429 },
        )
      }

      const json = (yield* Effect.promise(() => request.json())) as unknown
      const parsedBody = z
        .object({
          order_id: publicOrdersRowSchema.shape.id,
        })
        .safeParse(json)

      if (!parsedBody.success) {
        return NextResponse.json(
          { error: "order_id is required" },
          { status: 400 },
        )
      }
      const { order_id } = parsedBody.data

      const order = yield* Effect.promise(() => getOrderById(order_id))
      const owned =
        !!order &&
        ((user != null && order.user_id === user.id) ||
          (sid != null && order.sid === sid))
      if (!owned) {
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
