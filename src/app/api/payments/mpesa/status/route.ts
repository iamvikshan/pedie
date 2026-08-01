import { getOrderByPaymentRef } from "@/lib/data/orders"
import {
  ownsOrder,
  resolveOrderCaller,
} from "@/lib/helpers/orderOwnership.server"
import { querySTKStatus } from "@lib/payments/mpesa"
import { createAdminClient } from "@lib/supabase/admin"
import { NextResponse } from "next/server"

async function findOrderByCheckoutRequestId(checkoutRequestId: string) {
  const order = await getOrderByPaymentRef(checkoutRequestId)
  if (order) return order

  const supabase = createAdminClient()
  const { data } = await supabase
    .from("orders")
    .select("id, user_id, sid, gateway_transaction_id, status")
    .filter("payment_metadata->>checkout_request_id", "eq", checkoutRequestId)
    .single()

  if (!data) return null
  return {
    ...data,
    gateway_transaction_id: data.gateway_transaction_id ?? null,
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const checkoutRequestId = searchParams.get("checkoutRequestId")

  if (!checkoutRequestId) {
    return NextResponse.json(
      { error: "checkoutRequestId is required" },
      { status: 400 },
    )
  }

  try {
    const [caller, order] = await Promise.all([
      resolveOrderCaller(),
      findOrderByCheckoutRequestId(checkoutRequestId),
    ])
    if (!order || !ownsOrder(order, caller)) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 })
    }

    const result = await querySTKStatus(checkoutRequestId)
    const receiptNumber =
      order.status === "processing" ? order.gateway_transaction_id : null

    return NextResponse.json({
      ResultCode: result.ResultCode,
      ResultDesc: result.ResultDesc,
      MpesaReceiptNumber: receiptNumber,
    })
  } catch (err) {
    console.error({
      error: err,
      context: {
        function: "GET /api/payments/mpesa/status",
        checkoutRequestId,
      },
    })
    return NextResponse.json(
      { error: "Failed to check payment status" },
      { status: 500 },
    )
  }
}
