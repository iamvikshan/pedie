import { getUser } from "@lib/auth"
import { initiateSTKPush } from "@lib/payments/mpesa"
import { createRateLimiter } from "@lib/security/rateLimit"
import { createAdminClient } from "@lib/supabase/admin"
import type { Json } from "@app-types/supabase"
import { NextResponse } from "next/server"

const rateLimiter = createRateLimiter("mpesa-stkpush", {
  requests: 3,
  window: "1 m",
})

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
      amount: number
      order_id: string
    }
    const { phone, amount, order_id } = body

    if (!phone || !amount || !order_id) {
      return NextResponse.json(
        { error: "phone, amount, and order_id are required" },
        { status: 400 },
      )
    }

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

    try {
      const supabase = createAdminClient()

      await supabase
        .from("orders")
        .update({
          gateway_transaction_id: result.CheckoutRequestID,
          payment_method: "mpesa",
          payment_metadata: {
            checkout_request_id: result.CheckoutRequestID,
          } as Json,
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
