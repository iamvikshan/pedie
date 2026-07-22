import { getUser } from "@lib/auth"
import { getSessionId } from "@/lib/session"
import { MPESA_ENABLED } from "@/config"
import { initiateSTKPush } from "@lib/payments/mpesa"
import { createRateLimiter } from "@lib/security/rateLimit"
import { createAdminClient } from "@lib/supabase/admin"
import { publicOrdersRowSchema } from "@schemas/supazod"
import { NextResponse } from "next/server"
import { Effect, queryEffect } from "@/lib/effect"

const rateLimiter = createRateLimiter("mpesa-stkpush", {
  requests: 3,
  window: "1 m",
})

// Caller identity: a signed-in user (owns orders via `user_id`) OR a guest with
// a session cookie (owns orders via `sid`). The DB enforces exactly one owner
// per order via CHECK (user_id IS NOT NULL OR sid IS NOT NULL).
type OrderCaller = { userId?: string; sid?: string }

export async function POST(request: Request) {
  // Killswitch: hide M-Pesa during outages without a code deploy. The Safaricom
  // callback route (`/api/payments/mpesa/callback`) intentionally stays open so
  // in-flight STK pushes can still finalize; only initiation is gated here.
  if (!MPESA_ENABLED) {
    return NextResponse.json(
      {
        error:
          "M-Pesa payments are temporarily unavailable. Please use PayPal.",
      },
      { status: 503 },
    )
  }

  return Effect.runPromise(
    Effect.gen(function* () {
      // ── Auth (guest-friendly): user OR session id ──────────────────────
      const user = yield* Effect.promise(() => getUser())
      const sid = user ? null : yield* Effect.promise(() => getSessionId())
      if (!user && !sid) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
      }
      const caller: OrderCaller = user ? { userId: user.id } : { sid: sid! }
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

      // ── Input ──────────────────────────────────────────────────────────
      const body = (yield* Effect.promise(() => request.json())) as {
        phone?: string
        order_id?: string
      }
      const { phone, order_id } = body
      if (!phone || !order_id) {
        return NextResponse.json(
          { error: "phone and order_id are required" },
          { status: 400 },
        )
      }

      const supabase = createAdminClient()

      // ── Resolve order (admin client bypasses RLS for guest orders) ───────
      // queryEffect raises SupabaseQueryError on a DB error and NotFoundError
      // when the row is absent; both collapse to a 404 for the caller.
      const lookup = yield* queryEffect(
        "orders",
        supabase.from("orders").select("*").eq("id", order_id).single(),
      ).pipe(
        Effect.map(row => ({ ok: true as const, row })),
        Effect.catchTags({
          SupabaseQueryError: () =>
            Effect.succeed({
              ok: false as const,
              response: NextResponse.json(
                { error: "Order not found" },
                { status: 404 },
              ),
            }),
          NotFoundError: () =>
            Effect.succeed({
              ok: false as const,
              response: NextResponse.json(
                { error: "Order not found" },
                { status: 404 },
              ),
            }),
        }),
      )
      if (!lookup.ok) return lookup.response

      const parsed = publicOrdersRowSchema.safeParse(lookup.row)
      if (!parsed.success) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 })
      }
      const { user_id, sid: orderSid, status, amount_due_now } = parsed.data

      // ── Ownership + state guards ─────────────────────────────────────────
      const ownedByUser = caller.userId != null && user_id === caller.userId
      const ownedBySession = caller.sid != null && orderSid === caller.sid
      if (!ownedByUser && !ownedBySession) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 })
      }
      if (status !== "payment_due") {
        return NextResponse.json(
          { error: "Order is not awaiting payment" },
          { status: 409 },
        )
      }
      if (!amount_due_now || amount_due_now <= 0) {
        return NextResponse.json(
          { error: "Order has no deposit amount due" },
          { status: 400 },
        )
      }

      // ── Initiate STK push. Amount is the frozen deposit, never client input.
      const result = yield* Effect.promise(() =>
        initiateSTKPush({ phone, amount: amount_due_now, orderId: order_id }),
      )

      if (!result.CheckoutRequestID) {
        console.error("STK Push response missing CheckoutRequestID", {
          order_id,
          responseCode: result.ResponseCode,
        })
        return NextResponse.json(
          { error: "STK Push response incomplete" },
          { status: 502 },
        )
      }

      // ── Persist the checkout request id. The push already fired, so a
      // persistence failure must not 500 the customer — surface a soft warning.
      const persisted = yield* queryEffect(
        "orders",
        supabase
          .from("orders")
          .update({
            gateway_transaction_id: result.CheckoutRequestID,
            payment_method: "mpesa",
            updated_at: new Date().toISOString(),
          })
          .eq("id", order_id)
          .select("id")
          .single(),
      ).pipe(
        Effect.as(true),
        Effect.catchAll(persistError =>
          Effect.sync(() => {
            console.error("Order state persistence failed", {
              order_id,
              checkoutRequestId: result.CheckoutRequestID,
              error: persistError,
            })
            return false
          }),
        ),
      )

      if (!persisted) {
        return NextResponse.json({
          ...result,
          _warning: "Payment initiated but order state persistence failed",
        })
      }

      return NextResponse.json(result)
    }).pipe(
      Effect.catchAllDefect(error => {
        const errorName = error instanceof Error ? error.name : "UnknownError"
        console.error("STK Push failed", { errorType: errorName })
        return Effect.succeed(
          NextResponse.json({ error: "STK Push failed" }, { status: 500 }),
        )
      }),
    ),
  )
}
