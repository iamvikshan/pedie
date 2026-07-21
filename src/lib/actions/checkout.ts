"use server"

import { createClient } from "@/lib/supabase/server"
import { getOrCreateSessionId } from "@/lib/session"
import { Effect } from "@/lib/effect"
import { publicPostalAddressesInsertSchema } from "@schemas/supazod"
import { createPayPalOrder, getApprovalUrl } from "@lib/payments/paypal"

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

export async function createCheckoutSession(
  activeOrderId: string,
  shipping: unknown,
  billing: unknown,
): Promise<CheckoutResponse> {
  return Effect.runPromise(
    Effect.gen(function* () {
      const { shippingValidation, billingValidation } =
        validateCheckoutAddresses(shipping, billing)

      if (!shippingValidation.success || !billingValidation.success) {
        return yield* Effect.fail(
          new Error("Invalid shipping or billing address."),
        )
      }

      const supabase = yield* Effect.promise(() => createClient())

      const {
        data: { user },
      } = yield* Effect.promise(() => supabase.auth.getUser())

      if (!user) {
        return yield* Effect.fail(
          new Error("Authentication required for checkout."),
        )
      }

      const sessionId = yield* Effect.promise(() => getOrCreateSessionId())

      const { error: addressError } = yield* Effect.promise(() =>
        supabase
          .from("orders")
          .update({
            shipping_address: shippingValidation.data,
            billing_address: billingValidation.data,
          })
          .eq("id", activeOrderId),
      )

      if (addressError) {
        console.error("Failed to update order addresses:", addressError)
        return yield* Effect.fail(new Error("Failed to save delivery address."))
      }

      const checkoutArgs: { p_order_id: string; p_session_id?: string } = {
        p_order_id: activeOrderId,
      }
      if (sessionId) checkoutArgs.p_session_id = sessionId

      const { error: checkoutError } = yield* Effect.promise(() =>
        supabase.rpc("checkout_bag", checkoutArgs),
      )

      if (checkoutError) {
        console.error({
          action: "createCheckoutSession.checkout_bag",
          orderId: activeOrderId,
          error: checkoutError,
        })
        return yield* Effect.fail(new Error(checkoutError.message))
      }

      const { data: order, error: orderError } = yield* Effect.promise(() =>
        supabase
          .from("orders")
          .select("order_number, gateway_amount")
          .eq("id", activeOrderId)
          .single(),
      )

      if (orderError) {
        console.error("Failed to retrieve generated order details:", orderError)
        return yield* Effect.fail(
          new Error("Failed to retrieve order details."),
        )
      }

      const gatewayAmount = order.gateway_amount

      if (!gatewayAmount || gatewayAmount <= 0) {
        return yield* Effect.fail(
          new Error("Order deposit amount must be positive"),
        )
      }

      const paypalOrder = yield* Effect.promise(() =>
        createPayPalOrder({
          gatewayAmount,
          orderId: activeOrderId,
          description: `Store Order ${order.order_number ?? "ORDER"}`,
        }),
      )

      const approveUrl = getApprovalUrl(paypalOrder)

      if (!approveUrl) {
        return yield* Effect.fail(
          new Error("PayPal approval link was not returned."),
        )
      }

      return { success: true as const, url: approveUrl }
    }).pipe(
      Effect.catchAllDefect(error =>
        Effect.succeed({
          success: false as const,
          error:
            error instanceof Error
              ? error.message
              : "Failed to process checkout. Please try again.",
        }),
      ),
      Effect.catchAll(error =>
        Effect.succeed({
          success: false as const,
          error: error.message,
        }),
      ),
    ),
  )
}
