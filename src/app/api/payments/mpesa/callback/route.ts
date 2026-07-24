import { getOrderByPaymentRef } from "@/lib/data/orders"
import { sendOrderPaymentConfirmation } from "@lib/email/payment-confirmation"
import type { STKCallback } from "@lib/payments/mpesa"
import { parseCallback } from "@lib/payments/mpesa"
import { createAdminClient } from "@lib/supabase/admin"
import type { Json } from "@app-types/supabase"
import { after, NextResponse } from "next/server"

const TERMINAL_STATES = new Set(["processing", "delivered", "cancelled"])

const SAFARICOM_IP_RANGES = ["196.201.214.", "196.201.212.", "196.201.213."]

export async function POST(request: Request) {
  const clientIp =
    request.headers.get("x-real-ip")?.trim() ??
    request.headers.get("x-vercel-forwarded-for")?.trim() ??
    (() => {
      const forwarded = request.headers.get("x-forwarded-for")
      if (!forwarded) return ""
      const parts = forwarded.split(",")
      return parts[parts.length - 1]?.trim() ?? ""
    })()

  if (process.env.DARAJA_ENV === "production") {
    const isAllowed = SAFARICOM_IP_RANGES.some(prefix =>
      clientIp.startsWith(prefix),
    )
    if (!isAllowed) {
      console.warn(`M-Pesa callback: rejected IP ${clientIp}`)
      return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" })
    }
  }

  const expectedSecret = process.env.MPESA_CALLBACK_SECRET
  if (expectedSecret) {
    const providedSecret = request.headers.get("x-callback-secret")
    if (providedSecret !== expectedSecret) {
      console.warn("M-Pesa callback: invalid or missing secret")
      return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" })
    }
  }

  try {
    const body = (await request.json()) as STKCallback
    const result = parseCallback(body)
    const supabase = createAdminClient()

    const order = await getOrderByPaymentRef(result.checkoutRequestId)
    if (!order) {
      console.warn(
        "M-Pesa callback: no order found for CheckoutRequestID",
        result.checkoutRequestId,
      )
      return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" })
    }

    if (TERMINAL_STATES.has(order.status)) {
      return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" })
    }

    if (result.success) {
      // Update order table columns with the receipt number and raw payload metadata
      // (The database handle_order_payment_state_transition trigger automatically transitions status to 'processing')
      const { error: updateError } = await supabase
        .from("orders")
        .update({
          gateway_transaction_id:
            result.mpesaReceiptNumber ?? result.checkoutRequestId,
          payment_metadata: {
            checkout_request_id: result.checkoutRequestId,
            ...body,
          } as Json,
          payment_method: "mpesa",
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id)

      if (updateError) {
        console.error("M-Pesa payment state persistence failed", {
          error: { code: updateError.code, message: updateError.message },
          context: { function: "POST", orderId: order.id },
        })
        return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" })
      }

      // after(): the receipt send runs past the fast Safaricom 200 ack instead
      // of being killed on serverless teardown.
      after(() =>
        sendOrderPaymentConfirmation(order, {
          method: "mpesa",
          receiptNumber: result.mpesaReceiptNumber ?? "N/A",
        }),
      )
    } else {
      console.warn("M-Pesa payment failed:", result.resultDesc)
    }

    return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" })
  } catch (error) {
    console.error("Callback error:", error)
    return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" })
  }
}
