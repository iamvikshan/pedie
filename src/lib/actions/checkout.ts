"use server"

import { PAYPAL_API_URL, SITE_URL } from "@/config"
import { kesToUsd } from "@/lib/utils/pricing"
import { createClient } from "@/lib/supabase/server"
import { getOrCreateSessionId } from "@/lib/session"
import { rpcEffect, runSafe } from "@/lib/effect"
import { publicPostalAddressesInsertSchema } from "@schemas/supazod"

const checkoutAddressSchema = publicPostalAddressesInsertSchema.omit({
  id: true,
  user_id: true,
  created_at: true,
  updated_at: true,
  is_default: true,
  address_type: true,
})

type CheckoutResponse =
  | { success: true; url: string }
  | { success: false; error: string }

function validateCheckoutAddresses(shipping: unknown, billing: unknown) {
  const shippingValidation = checkoutAddressSchema.safeParse(shipping)
  const billingValidation = checkoutAddressSchema.safeParse(billing)
  return { shippingValidation, billingValidation }
}

/**
 * Validates shipping/billing addresses using the derived database schema,
 * triggers active-order-to-order conversion, generates a PayPal session via REST fetch calls,
 * and returns the approval URL.
 */
export async function createCheckoutSession(
  activeOrderId: string,
  shipping: unknown,
  billing: unknown,
): Promise<CheckoutResponse> {
  // 1. Validate addresses against the derived database schema
  const { shippingValidation, billingValidation } = validateCheckoutAddresses(
    shipping,
    billing,
  )

  if (!shippingValidation.success || !billingValidation.success) {
    return { success: false, error: "Invalid shipping or billing address." }
  }

  try {
    const supabase = await createClient()

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: "Authentication required for checkout." }
    }

    const sessionId = await getOrCreateSessionId()

    const { error: addressError } = await supabase
      .from("orders")
      .update({
        shipping_address: shippingValidation.data,
        billing_address: billingValidation.data,
      })
      .eq("id", activeOrderId)

    if (addressError) {
      console.error("Failed to update order addresses:", addressError)
      return { success: false, error: "Failed to save delivery address." }
    }

    const checkoutArgs: { p_order_id: string; p_session_id?: string } = {
      p_order_id: activeOrderId,
    }
    if (sessionId) checkoutArgs.p_session_id = sessionId

    const result = await runSafe(
      rpcEffect(async () => {
        const { data, error } = await supabase.rpc("checkout_bag", checkoutArgs)
        if (error) throw error
        return data
      }, "checkout_bag"),
    )

    if (!result.ok) {
      console.error({
        action: "createCheckoutSession.checkout_bag",
        orderId: activeOrderId,
        error: { code: result.error.code, message: result.error.message },
      })
      return { success: false, error: result.error.message }
    }

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("order_number, amount_due_now")
      .eq("id", activeOrderId)
      .single()

    if (orderError) {
      console.error("Failed to retrieve generated order details:", orderError)
      return { success: false, error: "Failed to retrieve order details." }
    }

    // amount_due_now is the authoritative charge for this checkout, frozen by
    // checkout_bag (full price for standard bags, deposit for preorder bags).
    const totalDue = order.amount_due_now

    const approveUrl = await generatePaypalCheckoutUrl(
      totalDue,
      order.order_number ?? "ORDER",
      activeOrderId,
    )

    return { success: true, url: approveUrl }
  } catch (error) {
    console.error("Unexpected checkout session error:", error)
    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to process checkout. Please try again.",
    }
  }
}

/**
 * Generates a PayPal checkout approval URL for the specified order details.
 */
async function generatePaypalCheckoutUrl(
  totalDue: number,
  orderNumber: string,
  orderId: string,
): Promise<string> {
  const clientId = process.env.PAYPAL_CLIENT_ID
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET

  if (!clientId || !clientSecret) {
    throw new Error("PayPal payment configuration is missing.")
  }

  // 1. Generate a PayPal OAuth Access Token
  const basicAuth = btoa(`${clientId}:${clientSecret}`)
  const tokenRes = await fetch(`${PAYPAL_API_URL}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${basicAuth}`,
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(10000),
  })

  if (!tokenRes.ok) {
    const errorText = await tokenRes.text()
    console.error("PayPal OAuth request failed:", errorText)
    throw new Error("Failed to authenticate with PayPal.")
  }

  const tokenData = (await tokenRes.json()) as { access_token: string }
  const accessToken = tokenData.access_token

  // 2. Create a PayPal Checkout Order
  const amountUsd = kesToUsd(totalDue)

  const paypalOrderRes = await fetch(`${PAYPAL_API_URL}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      "PayPal-Request-Id": orderId,
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          reference_id: orderNumber,
          description: `Store Order ${orderNumber}`,
          amount: {
            currency_code: "USD",
            value: amountUsd,
          },
        },
      ],
      payment_source: {
        paypal: {
          experience_context: {
            brand_name: "Store",
            landing_page: "NO_PREFERENCE",
            user_action: "PAY_NOW",
            return_url: `${SITE_URL}/checkout/success?orderId=${orderId}`,
            cancel_url: `${SITE_URL}/checkout?cancelled=true`,
          },
        },
      },
    }),
    signal: AbortSignal.timeout(10000),
  })

  if (!paypalOrderRes.ok) {
    const errorText = await paypalOrderRes.text()
    console.error("PayPal checkout order creation failed:", errorText)
    throw new Error("Failed to initialize PayPal payment session.")
  }

  const paypalOrder = (await paypalOrderRes.json()) as {
    id: string
    links: { href: string; rel: string; method: string }[]
  }

  // 3. Extract the approve link and return it
  const approveLink = paypalOrder.links.find(l => l.rel === "approve")?.href

  if (!approveLink) {
    throw new Error("PayPal approval link was not returned.")
  }

  return approveLink
}
