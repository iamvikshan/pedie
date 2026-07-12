import { PAYPAL_API_URL } from "@/config"
import type { Database, Json } from "@app-types/supabase"
import { createAdminClient } from "@lib/supabase/admin"
import { NextResponse } from "next/server"
import { z } from "zod"

const paypalWebhookSchema = z.object({
  event_type: z.string(),
  resource: z.object({
    id: z.string().optional(),
    status: z.string().optional(),
    custom_id: z.string().optional(),
    purchase_units: z
      .array(
        z.object({
          reference_id: z.string().optional(),
        }),
      )
      .optional(),
    supplementary_data: z
      .object({
        related_ids: z
          .object({
            order_id: z.string().optional(),
          })
          .optional(),
      })
      .optional(),
  }),
})

async function getPayPalAccessToken(): Promise<string> {
  const clientId = process.env.PAYPAL_CLIENT_ID
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET

  if (!clientId || !clientSecret) {
    throw new Error("PayPal client credentials are not configured.")
  }

  const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString(
    "base64",
  )
  const res = await fetch(`${PAYPAL_API_URL}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${basicAuth}`,
    },
    body: "grant_type=client_credentials",
  })

  if (!res.ok) {
    const errorText = await res.text()
    throw new Error(`Failed to fetch PayPal token: ${errorText}`)
  }

  const data = (await res.json()) as { access_token: string }
  return data.access_token
}

export async function POST(request: Request) {
  try {
    const jsonPayload: unknown = await request.json()
    const parseResult = paypalWebhookSchema.safeParse(jsonPayload)

    if (!parseResult.success) {
      console.error(
        "[PayPal Webhook] Invalid payload structure:",
        parseResult.error,
      )
      return NextResponse.json(
        { error: "Invalid webhook payload structure." },
        { status: 400 },
      )
    }

    const { event_type: eventType, resource } = parseResult.data

    console.log(`[PayPal Webhook] Received event: ${eventType}`)

    // 1. Identify PayPal Order ID & Local Order Number
    let paypalOrderId: string | undefined = undefined
    let orderNumber: string | undefined = undefined

    if (eventType === "CHECKOUT.ORDER.APPROVED") {
      paypalOrderId = resource.id
      orderNumber = resource.purchase_units?.[0]?.reference_id
    } else if (eventType === "PAYMENT.CAPTURE.COMPLETED") {
      paypalOrderId = resource.supplementary_data?.related_ids?.order_id
      orderNumber =
        resource.custom_id ?? resource.purchase_units?.[0]?.reference_id
    }

    if (!paypalOrderId && resource.id) {
      paypalOrderId = resource.id
    }

    // 2. If orderNumber is missing, fetch from PayPal API as fallback
    if (paypalOrderId && !orderNumber) {
      try {
        const token = await getPayPalAccessToken()
        const res = await fetch(
          `${PAYPAL_API_URL}/v2/checkout/orders/${paypalOrderId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        )
        if (res.ok) {
          const orderData = (await res.json()) as {
            purchase_units?: { reference_id?: string }[]
          }
          orderNumber = orderData.purchase_units?.[0]?.reference_id
        }
      } catch (err) {
        console.error("Failed to query PayPal order details:", err)
      }
    }

    if (!orderNumber) {
      console.error("Could not resolve local order number for webhook event.")
      return NextResponse.json(
        { error: "Order reference number not found." },
        { status: 400 },
      )
    }

    // 3. Initialize Supabase Admin Client using centralized helper
    const supabaseAdmin = createAdminClient()

    // Idempotency guard: only update orders in 'payment_due' status that haven't been completed/processed
    const { data: existing } = await supabaseAdmin
      .from("orders")
      .select("status, gateway_transaction_id")
      .eq("order_number", orderNumber)
      .single()

    if (existing?.status !== "payment_due" || existing.gateway_transaction_id) {
      return NextResponse.json({ received: true })
    }

    // 4. Update order status and attach gateway/metadata dynamically to satisfy exactOptionalPropertyTypes
    const updatePayload: Database["public"]["Tables"]["orders"]["Update"] = {
      status: "processing",
      payment_method: "paypal",
    }

    if (jsonPayload !== undefined) {
      updatePayload.payment_metadata = jsonPayload as Json
    }

    if (paypalOrderId !== undefined) {
      updatePayload.gateway_transaction_id = paypalOrderId
    }

    const { error: updateError } = await supabaseAdmin
      .from("orders")
      .update(updatePayload)
      .eq("order_number", orderNumber)

    if (updateError) {
      console.error("Failed to update order status:", updateError)
      return NextResponse.json(
        { error: "Failed to update order record." },
        { status: 500 },
      )
    }

    console.log(`[PayPal Webhook] Order ${orderNumber} updated to processing.`)
    return NextResponse.json({ received: true })
  } catch (error) {
    console.error("Unexpected error in PayPal webhook handler:", error)
    return NextResponse.json(
      { error: "Internal server error." },
      { status: 500 },
    )
  }
}
