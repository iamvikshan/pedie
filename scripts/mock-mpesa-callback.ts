import { z } from "zod"
import { config } from "../src/config"
import { createAdminClient } from "../src/lib/supabase/admin"

const LOCAL_HOSTNAMES = new Set(["127.0.0.1", "localhost"])

export function assertLocalTarget(urlString: string, label: string): URL {
  let parsed: URL
  try {
    parsed = new URL(urlString)
  } catch {
    throw new Error(`Invalid ${label} URL: ${urlString}`)
  }
  if (!LOCAL_HOSTNAMES.has(parsed.hostname)) {
    throw new Error(
      `Refusing to run mock-mpesa-callback against non-local ${label} host: ${parsed.hostname}`,
    )
  }
  return parsed
}

async function main() {
  const orderId = process.argv[2]
  if (!orderId) {
    console.error(
      "Usage: bun run scripts/mock-mpesa-callback.ts <order_id_uuid>",
    )
    process.exit(1)
  }

  try {
    assertLocalTarget(config.supabaseUrl, "Supabase")
    const siteBaseUrl = assertLocalTarget(
      process.env.SITE_URL ?? "http://localhost:3000",
      "SITE_URL",
    )
    const supabase = createAdminClient()
    const validatedOrderId = z.uuid().parse(orderId)

    // 1. Fetch the order & latest M-Pesa payment attempt
    const { data: order, error: fetchError } = await supabase
      .from("orders")
      .select("id, amount_due_now, currency")
      .eq("id", validatedOrderId)
      .single()

    if (fetchError) {
      console.error(
        `Error: Order not found for ID ${validatedOrderId}`,
        fetchError,
      )
      process.exit(1)
    }

    const { data: attempt, error: attemptError } = await supabase
      .from("payment_attempts")
      .select("id, gateway_tx_id")
      .eq("order_id", validatedOrderId)
      .eq("method", "mpesa")
      .order("created_at", { ascending: false })
      .order("seq", { ascending: false })
      .limit(1)
      .maybeSingle()

    if (attemptError) {
      console.error("Failed to look up M-Pesa payment attempt:", attemptError)
      process.exit(1)
    }

    let checkoutRequestId = attempt?.gateway_tx_id ?? null
    if (!checkoutRequestId) {
      checkoutRequestId = `ws_CO_mock_${Math.random().toString(36).substring(2, 15)}`
      console.log(
        `No existing gateway_tx_id found. Creating mock attempt reference: ${checkoutRequestId}`,
      )
      const { data: attemptId, error: initError } = await supabase.rpc(
        "init_payment_attempt",
        {
          p_order_id: validatedOrderId,
          p_method: "mpesa",
          p_amount: order.amount_due_now,
          p_currency: order.currency,
        },
      )
      if (initError || !attemptId) {
        console.error("Failed to initialize mock payment attempt:", initError)
        process.exit(1)
      }
      const { error: completeError } = await supabase.rpc(
        "complete_payment_attempt",
        {
          p_attempt_id: attemptId,
          p_gateway_tx_id: checkoutRequestId,
        },
      )
      if (completeError) {
        console.error("Failed to attach mock gateway reference:", completeError)
        process.exit(1)
      }
    }

    console.log(`Mocking M-Pesa STK Callback for Order: ${order.id}`)
    console.log(`CheckoutRequestID: ${checkoutRequestId}`)
    console.log(`Amount: ${order.amount_due_now}`)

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
              { Name: "Amount", Value: order.amount_due_now },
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
    const callbackUrl = new URL("/api/payments/mpesa/callback", siteBaseUrl)
      .href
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

if (import.meta.main) {
  void main()
}
