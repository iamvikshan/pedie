import { z } from "zod"
import { createAdminClient } from "../src/lib/supabase/admin"

const supabase = createAdminClient()

async function main() {
  const orderId = process.argv[2]
  if (!orderId) {
    console.error(
      "Usage: bun run scripts/mock-mpesa-callback.ts <order_id_uuid>",
    )
    process.exit(1)
  }

  try {
    const validatedOrderId = z.uuid().parse(orderId)

    // 1. Fetch the order
    const { data: order, error: fetchError } = await supabase
      .from("orders")
      .select("id, gateway_transaction_id, deposit_amount")
      .eq("id", validatedOrderId)
      .single()

    if (fetchError) {
      console.error(
        `Error: Order not found for ID ${validatedOrderId}`,
        fetchError,
      )
      process.exit(1)
    }

    let checkoutRequestId = order.gateway_transaction_id
    if (!checkoutRequestId) {
      checkoutRequestId = `ws_CO_mock_${Math.random().toString(36).substring(2, 15)}`
      console.log(
        `No existing gateway_transaction_id found. Assigning temporary mock reference: ${checkoutRequestId}`,
      )
      const { error: updateError } = await supabase
        .from("orders")
        .update({ gateway_transaction_id: checkoutRequestId })
        .eq("id", validatedOrderId)

      if (updateError) {
        console.error(
          "Failed to update order with temporary reference:",
          updateError,
        )
        process.exit(1)
      }
    }

    console.log(`Mocking M-Pesa STK Callback for Order: ${order.id}`)
    console.log(`CheckoutRequestID: ${checkoutRequestId}`)
    console.log(`Amount: ${order.deposit_amount}`)

    // 2. Build Callback Payload
    const callbackPayload = {
      Body: {
        stkCallback: {
          MerchantRequestID: "29115-3462613-1",
          CheckoutRequestID: checkoutRequestId,
          ResultCode: 0,
          ResultDesc: "The service request is processed successfully.",
          CallbackMetadata: {
            Item: [
              { Name: "Amount", Value: order.deposit_amount },
              {
                Name: "MpesaReceiptNumber",
                Value: `NL${Math.random().toString().substring(2, 12).toUpperCase()}`,
              },
              { Name: "Balance", Value: 0 },
              { Name: "TransactionDate", Value: 20260711153022 },
              { Name: "PhoneNumber", Value: 254712345678 },
            ],
          },
        },
      },
    }

    // 3. Post to Callback Endpoint
    const callbackUrl = `${process.env.SITE_URL ?? "http://localhost:3000"}/api/payments/mpesa/callback`
    console.log(`Sending POST request to: ${callbackUrl}`)

    const res = await fetch(callbackUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(callbackPayload),
    })

    if (!res.ok) {
      const errorText = await res.text()
      console.error(`Callback POST failed: ${res.status} ${errorText}`)
      process.exit(1)
    }

    const responseData = (await res.json()) as Record<string, unknown>
    console.log("Response from callback endpoint:", responseData)
    console.log("Mock callback successfully sent!")
  } catch (err) {
    console.error("Unexpected error running mock callback:", err)
    process.exit(1)
  }
}

void main()
