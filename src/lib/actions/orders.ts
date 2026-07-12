"use server"

import { initiateSTKPush } from "@lib/payments/mpesa"
import {
  createPayPalOrder as createPayPalOrderUtil,
  getApprovalUrl,
} from "@lib/payments/paypal"
import { getOrCreateSessionId } from "@lib/session"
import { createClient } from "@lib/supabase/server"
import { postalAddressSchema } from "@schemas/checkout"
import {
  publicOrderItemsInsertSchema,
  publicOrderItemsRowSchema,
} from "@schemas/supazod"
import { revalidatePath } from "next/cache"
import { z } from "zod"

type ActionResponse = { success: true } | { success: false; error: string }

/**
 * Adds an offer variant to the active order. If the item is already present,
 * increments its quantity.
 */
export async function addOrderItem(
  offerId: string,
  quantity: number = 1,
): Promise<ActionResponse> {
  const offerIdValidation =
    publicOrderItemsInsertSchema.shape.offer_id.safeParse(offerId)
  if (!offerIdValidation.success) {
    return { success: false, error: "Invalid offer ID." }
  }

  const quantityValidation =
    publicOrderItemsInsertSchema.shape.quantity.safeParse(quantity)
  if (!quantityValidation.success) {
    return { success: false, error: "Invalid quantity." }
  }

  const validatedOfferId = offerIdValidation.data
  const validatedQuantity = quantityValidation.data
  if (validatedQuantity <= 0) {
    return { success: false, error: "Quantity must be at least 1." }
  }

  try {
    const supabase = await createClient()

    // Retrieve the authenticated user (if logged in)
    const {
      data: { user },
    } = await supabase.auth.getUser()

    // Retrieve or lazily create a guest session ID only if not authenticated
    const sessionId = user ? undefined : await getOrCreateSessionId()

    // Build the RPC arguments dynamically to satisfy exactOptionalPropertyTypes
    const rpcArgs: { p_session_id?: string; p_user_id?: string } = {}
    if (user?.id) {
      rpcArgs.p_user_id = user.id
    }
    if (sessionId) {
      rpcArgs.p_session_id = sessionId
    }

    // Initialize or retrieve the active order using get_or_create_active_order RPC
    const { data: orderRpcRes, error: orderError } = await supabase.rpc(
      "get_or_create_active_order",
      rpcArgs,
    )

    if (orderError || !orderRpcRes) {
      console.error("Failed to get or create active order:", orderError)
      return { success: false, error: "Failed to initialize active order." }
    }

    // Parse jsonb returned fields safely
    const parsedActiveOrder = z
      .object({
        order_id: z.uuid(),
        status: z.string(),
        is_new: z.boolean(),
      })
      .safeParse(orderRpcRes)

    if (!parsedActiveOrder.success) {
      console.error(
        "Invalid active order schema from RPC:",
        parsedActiveOrder.error,
      )
      return { success: false, error: "Failed to initialize active order." }
    }

    const orderId = parsedActiveOrder.data.order_id

    // Atomic insert/update of the active order item using the owned,
    // draft-scoped add_to_draft_order RPC (targets order_items)
    const { error: insertError } = await supabase.rpc("add_to_draft_order", {
      p_order_id: orderId,
      p_offer_id: validatedOfferId,
      p_quantity: validatedQuantity,
    })

    if (insertError) {
      console.error("Error adding to active order:", insertError)
      return { success: false, error: "Failed to add item to active order." }
    }

    revalidatePath("/", "layout")
    return { success: true }
  } catch (error) {
    console.error("Unexpected error in addOrderItem Server Action:", error)
    return { success: false, error: "An unexpected error occurred." }
  }
}

/**
 * Updates the quantity of a specific active order item. If the quantity is set to 0,
 * delegates the operation to removeOrderItem.
 */
export async function updateOrderItemQuantity(
  orderItemId: string,
  quantity: number,
): Promise<ActionResponse> {
  const idValidation = publicOrderItemsRowSchema.shape.id.safeParse(orderItemId)
  if (!idValidation.success) {
    return { success: false, error: "Invalid order item ID." }
  }

  const quantityValidation =
    publicOrderItemsInsertSchema.shape.quantity.safeParse(quantity)
  if (!quantityValidation.success) {
    return { success: false, error: "Invalid quantity." }
  }

  const validatedOrderItemId = idValidation.data
  const validatedQuantity = quantityValidation.data

  if (validatedQuantity === 0) {
    return removeOrderItem(validatedOrderItemId)
  }

  try {
    const supabase = await createClient()

    const { error: updateError } = await supabase
      .from("order_items")
      .update({ quantity: validatedQuantity })
      .eq("id", validatedOrderItemId)

    if (updateError) {
      console.error("Error updating active order item quantity:", updateError)
      return { success: false, error: "Failed to update quantity." }
    }

    revalidatePath("/", "layout")
    return { success: true }
  } catch (error) {
    console.error(
      "Unexpected error in updateOrderItemQuantity Server Action:",
      error,
    )
    return { success: false, error: "An unexpected error occurred." }
  }
}

/**
 * Removes a specific active order item from the order.
 */
export async function removeOrderItem(
  orderItemId: string,
): Promise<ActionResponse> {
  const idValidation = publicOrderItemsRowSchema.shape.id.safeParse(orderItemId)
  if (!idValidation.success) {
    return { success: false, error: "Invalid order item ID." }
  }

  const validatedOrderItemId = idValidation.data

  try {
    const supabase = await createClient()

    const { error: deleteError } = await supabase
      .from("order_items")
      .delete()
      .eq("id", validatedOrderItemId)

    if (deleteError) {
      console.error("Error removing active order item:", deleteError)
      return {
        success: false,
        error: "Failed to remove item from active order.",
      }
    }

    revalidatePath("/", "layout")
    return { success: true }
  } catch (error) {
    console.error("Unexpected error in removeOrderItem Server Action:", error)
    return { success: false, error: "An unexpected error occurred." }
  }
}

/**
 * Updates contact information for an active draft order.
 */
export async function updateDraftContact(
  orderId: string,
  contactEmail: string,
  contactPhone: string,
): Promise<ActionResponse> {
  const emailValidation = z
    .string()
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Invalid contact email address.")
    .safeParse(contactEmail)
  if (!emailValidation.success) {
    return { success: false, error: "Invalid contact email address." }
  }

  const phoneValidation = z
    .string()
    .regex(/^254(7|1)[0-9]{8}$/)
    .safeParse(contactPhone)
  if (!phoneValidation.success) {
    return {
      success: false,
      error:
        "Phone number must be in Kenyan format: 2547XXXXXXXX or 2541XXXXXXXX",
    }
  }

  try {
    const supabase = await createClient()

    const { error } = await supabase
      .from("orders")
      .update({
        contact_email: emailValidation.data,
        contact_phone: phoneValidation.data,
      })
      .eq("id", orderId)
      .eq("status", "draft")

    if (error) {
      console.error("Error updating draft contact:", error)
      return { success: false, error: "Failed to update contact details." }
    }

    revalidatePath("/checkout", "page")
    return { success: true }
  } catch (err) {
    console.error("Unexpected error in updateDraftContact:", err)
    return { success: false, error: "An unexpected error occurred." }
  }
}

/**
 * Updates shipping address for an active draft order.
 */
export async function updateDraftShipping(
  orderId: string,
  shippingAddress: unknown,
): Promise<ActionResponse> {
  const addressValidation = postalAddressSchema.safeParse(shippingAddress)
  if (!addressValidation.success) {
    const firstError =
      addressValidation.error.issues[0]?.message ?? "Invalid address payload."
    return { success: false, error: firstError }
  }

  try {
    const supabase = await createClient()

    const { error } = await supabase
      .from("orders")
      .update({
        shipping_address: addressValidation.data,
      })
      .eq("id", orderId)
      .eq("status", "draft")

    if (error) {
      console.error("Error updating draft shipping address:", error)
      return { success: false, error: "Failed to update shipping address." }
    }

    revalidatePath("/checkout", "page")
    return { success: true }
  } catch (err) {
    console.error("Unexpected error in updateDraftShipping:", err)
    return { success: false, error: "An unexpected error occurred." }
  }
}

/**
 * Applies or removes a coupon code for an active draft order.
 */
export async function applyCoupon(
  orderId: string,
  code: string | null,
): Promise<ActionResponse> {
  const orderIdValidation = z.uuid().safeParse(orderId)
  if (!orderIdValidation.success) {
    return { success: false, error: "Invalid order ID." }
  }

  const validatedOrderId = orderIdValidation.data
  const trimmedCode = code && code.trim() !== "" ? code.trim() : null

  try {
    const supabase = await createClient()

    // Call apply_active_order_coupon RPC
    const { error } = await supabase.rpc("apply_active_order_coupon", {
      p_order_id: validatedOrderId,
      p_code: trimmedCode ?? "",
    })

    if (error) {
      console.error("Database error applying coupon:", error)
      return { success: false, error: error.message }
    }

    revalidatePath("/checkout", "page")
    return { success: true }
  } catch (err) {
    console.error("Unexpected error in applyCoupon Server Action:", err)
    return { success: false, error: "An unexpected error occurred." }
  }
}

/**
 * Submits the active draft order, transitioning it to payment_due.
 * Performs server-side validation on contact details, shipping address,
 * and items via the database-level transactional trigger checks.
 */
export async function submitOrder(
  orderId: string,
): Promise<
  { success: true; orderId: string } | { success: false; error: string }
> {
  const orderIdValidation = z.uuid().safeParse(orderId)
  if (!orderIdValidation.success) {
    return { success: false, error: "Invalid order ID." }
  }

  const validatedOrderId = orderIdValidation.data

  try {
    const supabase = await createClient()

    // 1. Secure pre-checks: verify contact and shipping are fully populated
    const { data: order, error: fetchError } = await supabase
      .from("orders")
      .select("contact_email, contact_phone, shipping_address, status")
      .eq("id", validatedOrderId)
      .single()

    if (fetchError) {
      return { success: false, error: "Order not found." }
    }

    if (order.status !== "draft") {
      return { success: false, error: "Order is not in active cart state." }
    }

    if (!order.contact_email || !order.contact_phone) {
      return { success: false, error: "Contact information is incomplete." }
    }

    if (!order.shipping_address) {
      return { success: false, error: "Shipping address is incomplete." }
    }

    // 2. Call checkout_active_order RPC
    const { data: submittedOrderId, error: checkoutError } = await supabase.rpc(
      "checkout_active_order",
      {
        p_order_id: validatedOrderId,
      },
    )

    if (checkoutError) {
      console.error("Database error during order checkout:", checkoutError)
      return { success: false, error: checkoutError.message }
    }

    if (!submittedOrderId) {
      return { success: false, error: "Failed to submit order." }
    }

    revalidatePath("/checkout", "page")
    return { success: true, orderId: submittedOrderId }
  } catch (err) {
    console.error("Unexpected error in submitOrder Server Action:", err)
    return { success: false, error: "An unexpected error occurred." }
  }
}

/**
 * Initiates an M-Pesa STK push payment for an order in 'payment_due' status.
 */
export async function initiateMpesaPayment(
  orderId: string,
): Promise<
  | { success: true; checkoutRequestId: string }
  | { success: false; error: string }
> {
  try {
    const validatedOrderId = z.uuid().parse(orderId)
    const supabase = await createClient()

    // 1. Get the order details
    const { data: order, error: fetchError } = await supabase
      .from("orders")
      .select("deposit_amount, contact_phone, status, order_number")
      .eq("id", validatedOrderId)
      .single()

    if (fetchError) {
      return { success: false, error: "Order not found." }
    }

    if (order.status !== "payment_due") {
      return { success: false, error: "Order is not in payment_due status." }
    }

    if (!order.contact_phone) {
      return { success: false, error: "Order contact phone is missing." }
    }

    const amountKes = order.deposit_amount
    if (amountKes <= 0) {
      return { success: false, error: "Order deposit amount must be positive." }
    }

    // 2. Call initiateSTKPush utility
    const response = await initiateSTKPush({
      phone: order.contact_phone,
      amount: amountKes,
      orderId: order.order_number ?? validatedOrderId,
      description: `Order ${order.order_number ?? ""}`,
    })

    if (response.ResponseCode !== "0") {
      return {
        success: false,
        error: response.ResponseDescription || "STK Push initiation failed.",
      }
    }

    // 3. Save checkoutRequestId into gateway_transaction_id so callback can locate the order
    const { error: updateError } = await supabase
      .from("orders")
      .update({
        gateway_transaction_id: response.CheckoutRequestID,
        payment_method: "mpesa",
      })
      .eq("id", validatedOrderId)

    if (updateError) {
      console.error(
        "Failed to update order with checkout request ID:",
        updateError,
      )
      return { success: false, error: "Failed to bind payment reference." }
    }

    return { success: true, checkoutRequestId: response.CheckoutRequestID }
  } catch (err) {
    console.error("Unexpected error in initiateMpesaPayment action:", err)
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "An unexpected error occurred.",
    }
  }
}

/**
 * Creates a PayPal order for an order in 'payment_due' status and returns its approval URL.
 */
export async function createPayPalOrder(
  orderId: string,
): Promise<
  | { success: true; paypalOrderId: string; approvalUrl: string }
  | { success: false; error: string }
> {
  try {
    const validatedOrderId = z.uuid().parse(orderId)
    const supabase = await createClient()

    // 1. Get order details
    const { data: order, error: fetchError } = await supabase
      .from("orders")
      .select("deposit_amount, status, order_number")
      .eq("id", validatedOrderId)
      .single()

    if (fetchError) {
      return { success: false, error: "Order not found." }
    }

    if (order.status !== "payment_due") {
      return { success: false, error: "Order is not in payment_due status." }
    }

    const amountKes = order.deposit_amount
    if (amountKes <= 0) {
      return { success: false, error: "Order deposit amount must be positive." }
    }

    // 2. Call our payment utility
    const paypalOrder = await createPayPalOrderUtil({
      amountKes,
      orderId: order.order_number ?? validatedOrderId,
      description: `Order ${order.order_number ?? ""}`,
    })

    const approvalUrl = getApprovalUrl(paypalOrder)
    if (!approvalUrl) {
      return {
        success: false,
        error: "Failed to generate PayPal approval URL.",
      }
    }

    // 3. Bind paypal order ID as the transient gateway transaction reference
    const { error: updateError } = await supabase
      .from("orders")
      .update({
        gateway_transaction_id: paypalOrder.id,
        payment_method: "paypal",
      })
      .eq("id", validatedOrderId)

    if (updateError) {
      console.error(
        "Failed to update order with PayPal reference:",
        updateError,
      )
      return { success: false, error: "Failed to bind payment reference." }
    }

    return {
      success: true,
      paypalOrderId: paypalOrder.id,
      approvalUrl,
    }
  } catch (err) {
    console.error("Unexpected error in createPayPalOrder action:", err)
    return {
      success: false,
      error:
        err instanceof Error ? err.message : "An unexpected error occurred.",
    }
  }
}

/**
 * Cancels an order that is in 'payment_due' status, automatically restoring stock and reclaiming promotions.
 */
export async function cancelOrder(orderId: string): Promise<ActionResponse> {
  const validation = z.uuid().safeParse(orderId)
  if (!validation.success) {
    return { success: false, error: "Invalid order ID." }
  }

  try {
    const supabase = await createClient()

    const { error } = await supabase
      .from("orders")
      .update({ status: "cancelled" })
      .eq("id", validation.data)
      .eq("status", "payment_due")

    if (error) {
      console.error("Error cancelling order:", error)
      return { success: false, error: "Failed to cancel order." }
    }

    revalidatePath("/", "layout")
    revalidatePath("/checkout", "page")
    return { success: true }
  } catch (err) {
    console.error("Unexpected error in cancelOrder server action:", err)
    return { success: false, error: "An unexpected error occurred." }
  }
}

/**
 * Signs up a guest user with their contact email and links the order to their new profile.
 */
export async function mergeGuestOrder(): Promise<ActionResponse> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { success: false, error: "You must be signed in." }
    }

    const sessionId = await getOrCreateSessionId()
    const { error } = await supabase.rpc("merge_guest_order", {
      p_user_id: user.id,
      p_session_id: sessionId,
    })

    if (error) {
      console.error("Failed to merge guest order:", error)
      return { success: false, error: "Failed to merge your order." }
    }

    return { success: true }
  } catch (err) {
    console.error("Unexpected error in mergeGuestOrder:", err)
    return { success: false, error: "An unexpected error occurred." }
  }
}

export async function registerGuestAndLinkOrder(
  orderId: string,
  password: string,
): Promise<ActionResponse> {
  const orderIdValidation = z.uuid().safeParse(orderId)
  if (!orderIdValidation.success) {
    return { success: false, error: "Invalid order ID." }
  }

  const passwordValidation = z.string().min(6).safeParse(password)
  if (!passwordValidation.success) {
    return { success: false, error: "Password must be at least 6 characters." }
  }

  try {
    const supabase = await createClient()

    // 1. Fetch order to get contact_email
    const { data: order, error: fetchError } = await supabase
      .from("orders")
      .select("contact_email, user_id")
      .eq("id", orderIdValidation.data)
      .single()

    if (fetchError) {
      return { success: false, error: "Order not found." }
    }

    if (order.user_id) {
      return {
        success: false,
        error: "Order is already linked to a user account.",
      }
    }

    if (!order.contact_email) {
      return { success: false, error: "Contact email is missing on order." }
    }

    // 2. Sign up user with contact_email and password
    const { data: signUpData, error: signUpError } = await supabase.auth.signUp(
      {
        email: order.contact_email,
        password: passwordValidation.data,
      },
    )

    if (signUpError || !signUpData.user) {
      console.error("Sign up error:", signUpError)
      return {
        success: false,
        error: signUpError?.message ?? "Sign up failed.",
      }
    }

    const newUserId = signUpData.user.id

    // 3. Update the order with the new user_id
    const { error: updateError } = await supabase
      .from("orders")
      .update({ user_id: newUserId })
      .eq("id", orderIdValidation.data)

    if (updateError) {
      console.error("Error linking order to user_id:", updateError)
      return { success: false, error: "Failed to link order to account." }
    }

    revalidatePath("/checkout/confirmation", "page")
    return { success: true }
  } catch (err) {
    console.error("Unexpected error in registerGuestAndLinkOrder:", err)
    return { success: false, error: "An unexpected error occurred." }
  }
}
