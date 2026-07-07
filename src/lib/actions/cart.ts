"use server"

import { createClient } from "@lib/supabase/server"
import { getOrCreateSessionId } from "@lib/session"
import { revalidatePath } from "next/cache"
import {
  publicCartItemsInsertSchema,
  publicCartItemsRowSchema,
} from "@app-types/supazod"

type ActionResponse = { success: true } | { success: false; error: string }

/**
 * Adds an offer variant to the cart. If the item is already present,
 * increments its quantity.
 */
export async function addToCart(
  offerId: string,
  quantity: number = 1,
): Promise<ActionResponse> {
  const offerIdValidation =
    publicCartItemsInsertSchema.shape.offer_id.safeParse(offerId)
  if (!offerIdValidation.success) {
    return { success: false, error: "Invalid offer ID." }
  }

  const quantityValidation =
    publicCartItemsInsertSchema.shape.quantity.safeParse(quantity)
  if (!quantityValidation.success) {
    return { success: false, error: "Invalid quantity." }
  }

  const validatedOfferId = offerIdValidation.data
  const validatedQuantity = quantityValidation.data ?? 1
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
    let sessionId: string | undefined = undefined
    if (!user) {
      sessionId = await getOrCreateSessionId()
    }

    // Build the RPC arguments dynamically to satisfy exactOptionalPropertyTypes
    const rpcArgs: { p_session_id?: string; p_user_id?: string } = {}
    if (user?.id) {
      rpcArgs.p_user_id = user.id
    } else if (sessionId) {
      rpcArgs.p_session_id = sessionId
    }

    // Initialize or retrieve the cart using get_or_create_cart RPC
    const { data: cartId, error: cartError } = await supabase.rpc(
      "get_or_create_cart",
      rpcArgs,
    )

    if (cartError || !cartId) {
      console.error("Failed to get or create cart:", cartError)
      return { success: false, error: "Failed to initialize shopping cart." }
    }

    // Atomic insert/update of the cart item using add_to_cart RPC
    const { error: insertError } = await supabase.rpc("add_to_cart", {
      p_cart_id: cartId,
      p_offer_id: validatedOfferId,
      p_quantity: validatedQuantity,
    })

    if (insertError) {
      console.error("Error adding to cart:", insertError)
      return { success: false, error: "Failed to add item to cart." }
    }

    revalidatePath("/", "layout")
    return { success: true }
  } catch (error) {
    console.error("Unexpected error in addToCart Server Action:", error)
    return { success: false, error: "An unexpected error occurred." }
  }
}

/**
 * Updates the quantity of a specific cart item. If the quantity is set to 0,
 * delegates the operation to removeFromCart.
 */
export async function updateCartItemQuantity(
  cartItemId: string,
  quantity: number,
): Promise<ActionResponse> {
  const idValidation = publicCartItemsRowSchema.shape.id.safeParse(cartItemId)
  if (!idValidation.success) {
    return { success: false, error: "Invalid cart item ID." }
  }

  const quantityValidation =
    publicCartItemsInsertSchema.shape.quantity.safeParse(quantity)
  if (!quantityValidation.success) {
    return { success: false, error: "Invalid quantity." }
  }

  const validatedCartItemId = idValidation.data
  const validatedQuantity = quantityValidation.data ?? 0

  if (validatedQuantity === 0) {
    return removeFromCart(validatedCartItemId)
  }

  try {
    const supabase = await createClient()

    const { error: updateError } = await supabase
      .from("cart_items")
      .update({ quantity: validatedQuantity })
      .eq("id", validatedCartItemId)

    if (updateError) {
      console.error("Error updating cart item quantity:", updateError)
      return { success: false, error: "Failed to update quantity." }
    }

    revalidatePath("/", "layout")
    return { success: true }
  } catch (error) {
    console.error(
      "Unexpected error in updateCartItemQuantity Server Action:",
      error,
    )
    return { success: false, error: "An unexpected error occurred." }
  }
}

/**
 * Removes a specific item from the cart.
 */
export async function removeFromCart(
  cartItemId: string,
): Promise<ActionResponse> {
  const idValidation = publicCartItemsRowSchema.shape.id.safeParse(cartItemId)
  if (!idValidation.success) {
    return { success: false, error: "Invalid cart item ID." }
  }

  const validatedCartItemId = idValidation.data

  try {
    const supabase = await createClient()

    const { error: deleteError } = await supabase
      .from("cart_items")
      .delete()
      .eq("id", validatedCartItemId)

    if (deleteError) {
      console.error("Error removing cart item:", deleteError)
      return { success: false, error: "Failed to remove item from cart." }
    }

    revalidatePath("/", "layout")
    return { success: true }
  } catch (error) {
    console.error("Unexpected error in removeFromCart Server Action:", error)
    return { success: false, error: "An unexpected error occurred." }
  }
}
