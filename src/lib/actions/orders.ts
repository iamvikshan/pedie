"use server"

import { getOrCreateSessionId, getSessionId } from "@lib/session"
import { createClient } from "@lib/supabase/server"
import { contactSchema, postalAddressSchema } from "@schemas/checkout"
import { offerSiblingsResponseSchema, type OfferSibling } from "@schemas/offers"
import {
  publicOffersRowSchema,
  publicOrderItemsInsertSchema,
  publicOrderItemsRowSchema,
  publicOrdersRowSchema,
} from "@schemas/supazod"
import { revalidatePath } from "next/cache"

import { rpcEffect, runSafe } from "@/lib/effect"

type ActionResponse = { success: true } | { success: false; error: string }

/** Adds one unique offer unit to its database-selected bag. */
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

    const sessionId =
      (await getSessionId()) ?? (user ? null : await getOrCreateSessionId())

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
 * Every unit of a product the shopper could be holding, anchored on ONE OFFER.
 *
 * Anchored on the offer rather than a bag line because everything the ranking
 * needs — product, variant, condition, offer_type — lives on the offer, and the
 * PDP has no bag line to anchor on. The bag drawer and the PDP are asking the
 * same question of the same catalogue.
 *
 * Each unit carries `order_item_id`: the caller's own bag line for it, or null.
 * Callers partition on that instead of asking separately what the shopper owns,
 * because a second answer to that question is a second bag. Ranking (same
 * variant first, then nearest condition, then cheapest) is the RPC's. Guest-safe
 * via SECURITY DEFINER; a visitor with no bag gets the group with every
 * `order_item_id` null.
 */
export async function getOfferSiblings(
  offerId: string,
): Promise<
  | { success: true; siblings: OfferSibling[] }
  | { success: false; error: string }
> {
  const idValidation = publicOffersRowSchema.shape.id.safeParse(offerId)
  if (!idValidation.success) {
    return { success: false, error: "Invalid offer ID." }
  }
  const validatedOfferId = idValidation.data

  try {
    const supabase = await createClient()

    const {
      data: { user },
    } = await supabase.auth.getUser()
    const sessionId =
      (await getSessionId()) ?? (user ? null : await getOrCreateSessionId())

    const siblingArgs: { p_offer_id: string; p_session_id?: string } = {
      p_offer_id: validatedOfferId,
    }
    if (sessionId) siblingArgs.p_session_id = sessionId

    const result = await runSafe(
      rpcEffect(async () => {
        const { data, error } = await supabase.rpc(
          "get_offer_siblings",
          siblingArgs,
        )
        if (error) throw error
        return data
      }, "get_offer_siblings"),
    )

    if (!result.ok) {
      console.error({
        action: "getOfferSiblings.get_offer_siblings",
        offerId: validatedOfferId,
        error: { code: result.error.code, message: result.error.message },
      })
      return { success: false, error: "Failed to load other units." }
    }

    const parsed = offerSiblingsResponseSchema.safeParse(result.data)
    if (!parsed.success) {
      console.error({
        action: "getOfferSiblings.parse",
        issues: parsed.error.issues,
      })
      return { success: false, error: "Unexpected siblings payload." }
    }

    return { success: true, siblings: parsed.data }
  } catch (error) {
    console.error("Unexpected error in getOfferSiblings Server Action:", error)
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
    const sessionId =
      (await getSessionId()) ?? (user ? null : await getOrCreateSessionId())

    // Guest-safe removal via SECURITY DEFINER RPC. A direct RLS-bound delete
    // silently no-ops for guest bags, which are owned by sid rather than
    // user_id, so the shopper clicks remove and nothing happens. The RPC
    // validates ownership (user OR sid) and that the order is still an active
    // bag.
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
  // `contactSchema` is the same pair the checkout form validates against, so
  // the action and the form cannot disagree about what a valid contact is. It
  // also normalizes the phone before matching, which means 0712345678 and
  // +254712345678 reach the column in the single form the DB stores.
  const contact = contactSchema.safeParse({
    contact_email: contactEmail,
    contact_phone: contactPhone,
  })
  if (!contact.success) {
    return {
      success: false,
      error: contact.error.issues[0]?.message ?? "Invalid contact details.",
    }
  }

  try {
    const supabase = await createClient()

    const { error } = await supabase
      .from("orders")
      .update({
        contact_email: contact.data.contact_email,
        contact_phone: contact.data.contact_phone,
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
  const orderIdValidation = publicOrdersRowSchema.shape.id.safeParse(orderId)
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
  const orderIdValidation = publicOrdersRowSchema.shape.id.safeParse(orderId)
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
 * Cancels an order that is in 'payment_due' status, automatically restoring stock and reclaiming promotions.
 */
export async function cancelOrder(orderId: string): Promise<ActionResponse> {
  const validation = publicOrdersRowSchema.shape.id.safeParse(orderId)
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
