import { getUser } from "@lib/auth"
import { initiateSTKPush } from "@lib/payments/mpesa"
import { createRateLimiter } from "@lib/security/rateLimit"
import { createAdminClient } from "@lib/supabase/admin"
import { publicOrdersRowSchema } from "@schemas/supazod"
import { NextResponse } from "next/server"

const rateLimiter = createRateLimiter("mpesa-stkpush", {
  requests: 3,
  window: "1 m",
})

type OrderResolution =
  | { ok: true; amount: number }
  | { ok: false; response: NextResponse }

/**
 * Fetch the order server-side, verify it belongs to the caller and is awaiting
 * payment, and derive the amount from the frozen deposit. Returns a typed
 * failure response on any guard violation.
 */
async function resolvePayableOrder(
  orderId: string,
  userId: string,
): Promise<OrderResolution> {
  const supabase = createAdminClient()

  const { data: order, error: orderError } = await supabase
    .from("orders")
    .select("*")
    .eq("id", orderId)
    .single()

  if (orderError) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Order not found" },
        { status: 404 },
      ),
    }
  }

  const parsed = publicOrdersRowSchema.safeParse(order)
  if (!parsed.success) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Order not found" },
        { status: 404 },
      ),
    }
  }
  const { user_id, status, amount_due_now } = parsed.data

  if (user_id !== userId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    }
  }

  if (status !== "payment_due") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Order is not awaiting payment" },
        { status: 409 },
      ),
    }
  }

  if (!amount_due_now || amount_due_now <= 0) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Order has no deposit amount due" },
        { status: 400 },
      ),
    }
  }

  return { ok: true, amount: amount_due_now }
}

export async function POST(request: Request) {
  try {
    const user = await getUser()
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { success } = await rateLimiter.limit(user.id)
    if (!success) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 })
    }

    const body = (await request.json()) as {
      phone: string
      order_id: string
    }
    const { phone, order_id } = body

    if (!phone || !order_id) {
      return NextResponse.json(
        { error: "phone and order_id are required" },
        { status: 400 },
      )
    }

    const resolution = await resolvePayableOrder(order_id, user.id)
    if (!resolution.ok) {
      return resolution.response
    }
    const amount = resolution.amount

    const result = await initiateSTKPush({ phone, amount, orderId: order_id })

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

    const supabase = createAdminClient()
    try {
      await supabase
        .from("orders")
        .update({
          gateway_transaction_id: result.CheckoutRequestID,
          payment_method: "mpesa",
          updated_at: new Date().toISOString(),
        })
        .eq("id", order_id)
    } catch (persistError) {
      const errorName =
        persistError instanceof Error ? persistError.name : "UnknownError"
      console.error("Order state persistence failed", {
        order_id,
        checkoutRequestId: result.CheckoutRequestID,
        errorType: errorName,
      })
      return NextResponse.json({
        ...result,
        _warning: "Payment initiated but order state persistence failed",
      })
    }

    return NextResponse.json(result)
  } catch (error) {
    const errorName = error instanceof Error ? error.name : "UnknownError"
    console.error("STK Push failed", { errorType: errorName })
    return NextResponse.json({ error: "STK Push failed" }, { status: 500 })
  }
}
