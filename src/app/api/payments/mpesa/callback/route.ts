import { getOrderByPaymentRef } from "@/lib/data/orders"
import { sendPaymentConfirmation } from "@lib/email/send"
import { formatUserName } from "@lib/utils/user"
import type { STKCallback } from "@lib/payments/mpesa"
import { parseCallback } from "@lib/payments/mpesa"
import { createAdminClient } from "@lib/supabase/admin"
import type { Json } from "@app-types/supabase"
import { NextResponse } from "next/server"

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
      await supabase
        .from("orders")
        .update({
          gateway_transaction_id:
            result.mpesaReceiptNumber ?? result.checkoutRequestId,
          payment_metadata: body as Json,
          payment_method: "mpesa",
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id)

      // Fire-and-forget email notification
      void (async () => {
        try {
          const { data: userData } = await supabase.auth.admin.getUserById(
            order.user_id ?? "",
          )
          if (userData.user?.email) {
            const meta = userData.user.user_metadata as Record<string, unknown>
            await sendPaymentConfirmation(userData.user.email, {
              userName: formatUserName(
                meta.first_name as string | undefined,
                meta.last_name as string | undefined,
                meta.full_name as string | undefined,
              ),
              orderId: order.id,
              amount: order.deposit_amount,
              paymentMethod: "mpesa",
              receiptNumber: result.mpesaReceiptNumber ?? "N/A",
            })
          }
        } catch (err) {
          console.error(
            "Failed to send M-Pesa payment confirmation email:",
            err,
          )
        }
      })()
    } else {
      // Log the failure in payment_metadata, but do NOT cancel the order (leave as payment_due for retry)
      await supabase
        .from("orders")
        .update({
          payment_metadata: body as Json,
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id)
      console.warn("M-Pesa payment failed:", result.resultDesc)
    }

    return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" })
  } catch (error) {
    console.error("Callback error:", error)
    return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" })
  }
}
