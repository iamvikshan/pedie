import { getOrderById } from "@/lib/data/orders"
import { ownsOrder, resolveOrderCaller } from "@lib/order-ownership.server"
import { getPayPalOrderStatus } from "@lib/payments/paypal"
import { NextResponse } from "next/server"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const paypalOrderId = searchParams.get("paypalOrderId")
  const orderId = searchParams.get("orderId")

  if (!paypalOrderId || !orderId) {
    return NextResponse.json(
      { error: "paypalOrderId and orderId are required" },
      { status: 400 },
    )
  }

  try {
    const [caller, order] = await Promise.all([
      resolveOrderCaller(),
      getOrderById(orderId),
    ])
    if (
      !order ||
      !ownsOrder(order, caller) ||
      order.gateway_transaction_id !== paypalOrderId
    ) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 })
    }

    const result = await getPayPalOrderStatus(paypalOrderId)
    return NextResponse.json({
      status: result.status,
      paypalOrderId: result.id,
    })
  } catch {
    return NextResponse.json(
      { error: "Failed to check payment status" },
      { status: 500 },
    )
  }
}
