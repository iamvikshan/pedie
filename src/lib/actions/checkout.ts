"use server"

import { createClient } from "@/lib/supabase/server"
import { publicPostalAddressesInsertSchema } from "@app-types/supazod"
import { kesToUsd } from "@/lib/pricing"
import { SITE_URL } from "@/config"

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

/**
 * Validates shipping/billing addresses using the derived database schema,
 * triggers cart-to-order conversion, generates a PayPal session via REST fetch calls,
 * and returns the approval URL.
 */
export async function createCheckoutSession(
  cartId: string,
  shipping: unknown,
  billing: unknown,
): Promise<CheckoutResponse> {
  // 1. Validate addresses against the derived database schema
  const shippingValidation = checkoutAddressSchema.safeParse(shipping)
  const billingValidation = checkoutAddressSchema.safeParse(billing)

  if (!shippingValidation.success || !billingValidation.success) {
    return { success: false, error: "Invalid shipping or billing address." }
  }

  try {
    const supabase = await createClient()

    // 2. Verify the user is authenticated
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: "Authentication required for checkout." }
    }

    // 3. Call the atomic checkout_cart_to_order database RPC
    const { data: orderId, error: checkoutError } = await supabase.rpc(
      "checkout_cart_to_order",
      {
        p_cart_id: cartId,
        p_shipping_address: shippingValidation.data,
        p_billing_address: billingValidation.data,
      },
    )

    if (checkoutError || !orderId) {
      console.error("checkout_cart_to_order RPC failure:", checkoutError)
      return {
        success: false,
        error: checkoutError?.message ?? "Failed to process checkout.",
      }
    }

    // 4. Retrieve the newly created order's totals and order number
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("order_number, total_due")
      .eq("id", orderId)
      .single()

    if (orderError) {
      console.error("Failed to retrieve generated order details:", orderError)
      return { success: false, error: "Failed to retrieve order details." }
    }

    const clientId = process.env.PAYPAL_CLIENT_ID
    const clientSecret = process.env.PAYPAL_SECRET_KEY

    if (!clientId || !clientSecret) {
      console.error("PayPal credentials not configured on the server.")
      return {
        success: false,
        error: "PayPal payment configuration is missing.",
      }
    }

    // 5. Generate a PayPal OAuth Access Token
    const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString(
      "base64",
    )
    const tokenRes = await fetch(
      "https://api-m.sandbox.paypal.com/v1/oauth2/token",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Basic ${basicAuth}`,
        },
        body: "grant_type=client_credentials",
      },
    )

    if (!tokenRes.ok) {
      const errorText = await tokenRes.text()
      console.error("PayPal OAuth request failed:", errorText)
      return { success: false, error: "Failed to authenticate with PayPal." }
    }

    const tokenData = (await tokenRes.json()) as { access_token: string }
    const accessToken = tokenData.access_token

    // 6. Create a PayPal Checkout Order
    const amountUsd = kesToUsd(order.total_due)

    const paypalOrderRes = await fetch(
      "https://api-m.sandbox.paypal.com/v2/checkout/orders",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          intent: "CAPTURE",
          purchase_units: [
            {
              reference_id: order.order_number,
              description: `Store Order ${order.order_number}`,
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
      },
    )

    if (!paypalOrderRes.ok) {
      const errorText = await paypalOrderRes.text()
      console.error("PayPal checkout order creation failed:", errorText)
      return {
        success: false,
        error: "Failed to initialize PayPal payment session.",
      }
    }

    const paypalOrder = (await paypalOrderRes.json()) as {
      id: string
      links: { href: string; rel: string; method: string }[]
    }

    // 7. Extract the approve link and return it
    const approveLink = paypalOrder.links.find(l => l.rel === "approve")?.href

    if (!approveLink) {
      console.error("Approval link not found in PayPal response payload.")
      return {
        success: false,
        error: "PayPal approval link was not returned.",
      }
    }

    return { success: true, url: approveLink }
  } catch (error) {
    console.error("Unexpected checkout session error:", error)
    return { success: false, error: "An unexpected checkout error occurred." }
  }
}
