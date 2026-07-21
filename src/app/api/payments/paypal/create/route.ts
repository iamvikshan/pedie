import { getOrderById } from "@/lib/data/orders"
import { getUser } from "@lib/auth"
import { createPayPalOrder, getApprovalUrl } from "@lib/payments/paypal"
import { createRateLimiter } from "@lib/security/rateLimit"
import { NextResponse } from "next/server"

const rateLimiter = createRateLimiter("paypal-create", {
  requests: 5,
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

    const { order_id } = (await request.json()) as { order_id: string }

    if (!order_id) {
      return NextResponse.json(
        { error: "order_id is required" },
        { status: 400 },
      )
    }

    const order = await getOrderById(order_id)
    if (order?.user_id !== user.id) {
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

    const amountKes = order.amount_due_now

    if (amountKes <= 0) {
      return NextResponse.json(
        { error: "Order deposit amount must be positive" },
        { status: 400 },
      )
    }

    const paypalOrder = await createPayPalOrder({
      amountKes,
      orderId: order_id,
    })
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
  } catch (error) {
    const errorName = error instanceof Error ? error.name : "UnknownError"
    console.error("PayPal create error:", { errorType: errorName })
    return NextResponse.json(
      { error: "Failed to create PayPal order" },
      { status: 500 },
    )
  }
}
