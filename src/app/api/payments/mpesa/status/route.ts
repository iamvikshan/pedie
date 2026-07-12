import { getOrderByPaymentRef } from "@/lib/data/orders"
import { querySTKStatus } from "@lib/payments/mpesa"
import { createAdminClient } from "@lib/supabase/admin"
import { NextResponse } from "next/server"

async function findOrderByCheckoutRequestId(checkoutRequestId: string) {
  const order = await getOrderByPaymentRef(checkoutRequestId)
  if (order) return order

  const supabase = createAdminClient()
  const { data } = await supabase
    .from("orders")
    .select("gateway_transaction_id, status")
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
    const result = await querySTKStatus(checkoutRequestId)
    const order = await findOrderByCheckoutRequestId(checkoutRequestId)
    const receiptNumber =
      order?.status === "processing" ? order.gateway_transaction_id : null

    return NextResponse.json({
      ResultCode: result.ResultCode,
      ResultDesc: result.ResultDesc,
      MpesaReceiptNumber: receiptNumber,
    })
  } catch {
    return NextResponse.json(
      { error: "Failed to check payment status" },
      { status: 500 },
    )
  }
}
