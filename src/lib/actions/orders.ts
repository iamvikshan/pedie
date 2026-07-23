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
  bagItemSiblingsResponseSchema,
  type BagItemSibling,
} from "@schemas/offers"
import {
  publicOrderItemsInsertSchema,
  publicOrderItemsRowSchema,
} from "@schemas/supazod"
import { revalidatePath } from "next/cache"
import { z } from "zod"

import { rpcEffect, runSafe } from "@/lib/effect"

type ActionResponse = { success: true } | { success: false; error: string }

/**
 * Adds an offer variant to the bag. If the item is already present,
 * increments its quantity.
 */
function validateOrderItemInput(
  offerId: string,
  quantity: number,
): { error: string } | null {
  const offerIdValidation =
    publicOrderItemsInsertSchema.shape.offer_id.safeParse(offerId)
  if (!offerIdValidation.success) return { error: "Invalid offer ID." }
  const quantityValidation =
    publicOrderItemsInsertSchema.shape.quantity.safeParse(quantity)
  if (!quantityValidation.success) return { error: "Invalid quantity." }
  if (quantityValidation.data <= 0)
    return { error: "Quantity must be at least 1." }
  return null
}

export async function addOrderItem(
  offerId: string,
  quantity: number = 1,
): Promise<ActionResponse> {
  const validationError = validateOrderItemInput(offerId, quantity)
  if (validationError) return { success: false, error: validationError.error }

  const validatedOfferId =
    publicOrderItemsInsertSchema.shape.offer_id.parse(offerId)
  const validatedQuantity =
    publicOrderItemsInsertSchema.shape.quantity.parse(quantity)

  try {
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()

    const sessionId = user ? undefined : await getOrCreateSessionId()

    // Single fat RPC: the DB resolves the offer's bag (standard vs preorder)
    // from its offer_type, gets/creates that bag, and adds the item. The client
    // never picks a bag. Off-platform offers (affiliate/offsite) are rejected.
    const addArgs: {
      p_offer_id: string
      p_quantity: number
      p_user_id?: string
      p_session_id?: string
    } = {
      p_offer_id: validatedOfferId,
      p_quantity: validatedQuantity,
    }
    if (user?.id) addArgs.p_user_id = user.id
    if (sessionId) addArgs.p_session_id = sessionId

    const insertResult = await runSafe(
      rpcEffect(async () => {
        const { data, error } = await supabase.rpc("add_offer_to_bag", addArgs)
        if (error) throw error
        return data
      }, "add_offer_to_bag"),
    )

    if (!insertResult.ok) {
      console.error({
        action: "addOrderItem.add_offer_to_bag",
        offerId: validatedOfferId,
        quantity: validatedQuantity,
        error: {
          code: insertResult.error.code,
          message: insertResult.error.message,
        },
      })
      return { success: false, error: "Failed to add item to bag." }
    }

    revalidatePath("/", "layout")
    return { success: true }
  } catch (error) {
    console.error("Unexpected error in addOrderItem Server Action:", error)
    return { success: false, error: "An unexpected error occurred." }
  }
}

/**
 * Ranked sibling units for a bag line — alternate physical units of the same
 * product the shopper can add. All ranking (same variant first, then nearest
 * condition, then cheapest) is computed by the get_bag_item_siblings RPC; this
 * action resolves the caller (user OR guest session) and parses the DB-emitted
 * list. Guest-safe via the SECURITY DEFINER RPC.
 */
export async function getBagItemSiblings(
  orderItemId: string,
): Promise<
  | { success: true; siblings: BagItemSibling[] }
  | { success: false; error: string }
> {
  const idValidation = publicOrderItemsRowSchema.shape.id.safeParse(orderItemId)
  if (!idValidation.success) {
    return { success: false, error: "Invalid order item ID." }
  }
  const validatedOrderItemId = idValidation.data

  try {
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()
    const sessionId = user ? undefined : await getOrCreateSessionId()

    const siblingArgs: { p_order_item_id: string; p_session_id?: string } = {
      p_order_item_id: validatedOrderItemId,
    }
    if (sessionId) siblingArgs.p_session_id = sessionId

    const result = await runSafe(
      rpcEffect(async () => {
        const { data, error } = await supabase.rpc(
          "get_bag_item_siblings",
          siblingArgs,
        )
        if (error) throw error
        return data
      }, "get_bag_item_siblings"),
    )

    if (!result.ok) {
      console.error({
        action: "getBagItemSiblings.get_bag_item_siblings",
        orderItemId: validatedOrderItemId,
        error: { code: result.error.code, message: result.error.message },
      })
      return { success: false, error: "Failed to load similar units." }
    }

    const parsed = bagItemSiblingsResponseSchema.safeParse(result.data)
    if (!parsed.success) {
      console.error({
        action: "getBagItemSiblings.parse",
        issues: parsed.error.issues,
      })
      return { success: false, error: "Unexpected siblings payload." }
    }

    return { success: true, siblings: parsed.data }
  } catch (error) {
    console.error(
      "Unexpected error in getBagItemSiblings Server Action:",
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

    const {
      data: { user },
    } = await supabase.auth.getUser()
    const sessionId = user ? undefined : await getOrCreateSessionId()

    // Guest-safe removal via SECURITY DEFINER RPC. A direct RLS-bound delete
    // silently no-ops for guest bags (owned by sid, not user_id) — the old
    // "cannot remove from bag" bug. The RPC validates ownership (user OR sid)
    // and that the order is still an active bag.
    const removeArgs: { p_order_item_id: string; p_session_id?: string } = {
      p_order_item_id: validatedOrderItemId,
    }
    if (sessionId) removeArgs.p_session_id = sessionId

    const removeResult = await runSafe(
      rpcEffect(async () => {
        const { data, error } = await supabase.rpc(
          "remove_bag_item",
          removeArgs,
        )
        if (error) throw error
        return data
      }, "remove_bag_item"),
    )

    if (!removeResult.ok) {
      console.error({
        action: "removeOrderItem.remove_bag_item",
        orderItemId: validatedOrderItemId,
        error: {
          code: removeResult.error.code,
          message: removeResult.error.message,
        },
      })
      return { success: false, error: "Failed to remove item from bag." }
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
      .eq("status", "bag")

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
      .eq("status", "bag")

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
 * Applies or removes a coupon code for a bag.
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

    const sessionId = await getOrCreateSessionId()

    const couponArgs: {
      p_order_id: string
      p_code: string
      p_session_id?: string
    } = {
      p_order_id: validatedOrderId,
      p_code: trimmedCode ?? "",
    }
    if (sessionId) couponArgs.p_session_id = sessionId

    const result = await runSafe(
      rpcEffect(async () => {
        const { data, error } = await supabase.rpc(
          "apply_bag_coupon",
          couponArgs,
        )
        if (error) throw error
        return data
      }, "apply_bag_coupon"),
    )

    if (!result.ok) {
      console.error({
        action: "applyCoupon",
        orderId: validatedOrderId,
        code: result.error.code,
        message: result.error.message,
      })
      const userMessage =
        result.error.code === "P0001"
          ? result.error.message
          : "Unable to apply coupon. Please try again."
      return { success: false, error: userMessage }
    }

    revalidatePath("/checkout", "page")
    return { success: true }
  } catch (err) {
    console.error("Unexpected error in applyCoupon Server Action:", err)
    return { success: false, error: "An unexpected error occurred." }
  }
}

/**
 * Submits the bag, transitioning it to payment_due.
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

    const { data: order, error: fetchError } = await supabase
      .from("orders")
      .select("contact_email, contact_phone, shipping_address, status")
      .eq("id", validatedOrderId)
      .single()

    if (fetchError) {
      console.error({
        action: "submitOrder.fetchError",
        orderId: validatedOrderId,
        error: { code: fetchError.code, message: fetchError.message },
      })
      return { success: false, error: "Order not found." }
    }

    // Idempotent for freeze-on-pay: an already-frozen order is a no-op success,
    // so the payment components can call this at pay time (and on retry) safely.
    if (order.status === "payment_due") {
      return { success: true, orderId: validatedOrderId }
    }
    if (order.status !== "bag") {
      return { success: false, error: "Order is not in bag state." }
    }

    if (!order.contact_email || !order.contact_phone) {
      return { success: false, error: "Contact information is incomplete." }
    }

    if (!order.shipping_address) {
      return { success: false, error: "Shipping address is incomplete." }
    }

    const sessionId = await getOrCreateSessionId()
    const checkoutArgs: { p_order_id: string; p_session_id?: string } = {
      p_order_id: validatedOrderId,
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
        action: "submitOrder.checkout_bag",
        orderId: validatedOrderId,
        error: { code: result.error.code, message: result.error.message },
      })
      return { success: false, error: result.error.message }
    }

    // Deliberately NO revalidatePath here. submitOrder runs mid-payment
    // (freeze-on-pay) from the checkout page itself; revalidating "/checkout"
    // would re-render the page under the in-flight payment and could interrupt
    // the PayPal popup or reset the flow. The client redirects to the
    // confirmation page (which reads fresh state) once payment succeeds.
    return { success: true, orderId: validatedOrderId }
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
      .select("amount_due_now, contact_phone, status, order_number")
      .eq("id", validatedOrderId)
      .single()

    if (fetchError) {
      console.error({
        action: "initiateMpesaPayment.fetchError",
        orderId: validatedOrderId,
        error: { code: fetchError.code, message: fetchError.message },
      })
      return { success: false, error: "Order not found." }
    }

    if (order.status !== "payment_due") {
      return { success: false, error: "Order is not in payment_due status." }
    }

    if (!order.contact_phone) {
      return { success: false, error: "Order contact phone is missing." }
    }

    const amountKes = order.amount_due_now
    if (amountKes <= 0) {
      return { success: false, error: "Order amount due must be positive." }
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

    const { data: order, error: fetchError } = await supabase
      .from("orders")
      .select("amount_due_now, status, order_number, gateway_amount")
      .eq("id", validatedOrderId)
      .single()

    if (fetchError) {
      console.error({
        action: "createPayPalOrder.fetchError",
        orderId: validatedOrderId,
        error: { code: fetchError.code, message: fetchError.message },
      })
      return { success: false, error: "Order not found." }
    }

    if (order.status !== "payment_due") {
      return { success: false, error: "Order is not in payment_due status." }
    }

    const gatewayAmount = order.gateway_amount
    if (gatewayAmount === null || gatewayAmount <= 0) {
      return { success: false, error: "Order amount due must be positive." }
    }

    // 2. Call our payment utility
    const paypalOrder = await createPayPalOrderUtil({
      gatewayAmount,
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
      console.error({
        action: "registerGuestAndLinkOrder",
        error: { code: fetchError.code, message: fetchError.message },
      })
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
