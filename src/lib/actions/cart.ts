"use server"

import { createClient } from "@lib/supabase/server"
import { getOrCreateSessionId } from "@lib/session"
import { revalidatePath } from "next/cache"
import { publicCartItemsInsertSchema } from "@app-types/supazod"

type ActionResponse =
  | { success: true }
  | { success: false; error: string }

/**
 * Adds an offer variant to the cart. If the item is already present,
 * increments its quantity.
 */
export async function addToCart(
  offerId: string,
  quantity: number = 1
): Promise<ActionResponse> {
  const offerIdValidation = publicCartItemsInsertSchema.shape.offer_id.safeParse(offerId)
  if (!offerIdValidation.success) {
    return { success: false, error: "Invalid offer ID." }
  }

  const quantityValidation = publicCartItemsInsertSchema.shape.quantity.safeParse(quantity)
  if (!quantityValidation.success) {
    return { success: false, error: "Invalid quantity." }
  }

  const validatedOfferId = offerIdValidation.data
  if (!validatedOfferId) {
    return { success: false, error: "Invalid offer ID." }
  }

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

    // Retrieve or lazily create a guest session ID
    const sessionId = await getOrCreateSessionId()

    // Build the RPC arguments dynamically to satisfy exactOptionalPropertyTypes
    const rpcArgs: { p_session_id?: string; p_user_id?: string } = {
      p_session_id: sessionId,
    }
    if (user?.id) {
      rpcArgs.p_user_id = user.id
    }

    // Initialize or retrieve the cart using get_or_create_cart RPC
    const { data: cartId, error: cartError } = await supabase.rpc(
      "get_or_create_cart",
      rpcArgs
    )

    if (cartError || !cartId) {
      console.error("Failed to get or create cart:", cartError)
      return { success: false, error: "Failed to initialize shopping cart." }
    }

    // Check if the offer already exists in the cart_items
    const { data: existingItem, error: fetchError } = await supabase
      .from("cart_items")
      .select("id, quantity")
      .eq("cart_id", cartId)
      .eq("offer_id", validatedOfferId)
      .maybeSingle()

    if (fetchError) {
      console.error("Error fetching existing cart item:", fetchError)
      return { success: false, error: "Failed to verify cart items." }
    }

    if (existingItem) {
      // Update quantity
      const newQuantity = existingItem.quantity + validatedQuantity
      const { error: updateError } = await supabase
        .from("cart_items")
        .update({ quantity: newQuantity })
        .eq("id", existingItem.id)

      if (updateError) {
        console.error("Error updating cart item quantity:", updateError)
        return { success: false, error: "Failed to update item quantity." }
      }
    } else {
      // Insert new cart item
      const { error: insertError } = await supabase
        .from("cart_items")
        .insert({
          cart_id: cartId,
          offer_id: validatedOfferId,
          quantity: validatedQuantity,
        })

      if (insertError) {
        console.error("Error inserting cart item:", insertError)
        return { success: false, error: "Failed to add item to cart." }
      }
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
  quantity: number
): Promise<ActionResponse> {
  const idValidation = publicCartItemsInsertSchema.shape.id.safeParse(cartItemId)
  if (!idValidation.success) {
    return { success: false, error: "Invalid cart item ID." }
  }

  const quantityValidation = publicCartItemsInsertSchema.shape.quantity.safeParse(quantity)
  if (!quantityValidation.success) {
    return { success: false, error: "Invalid quantity." }
  }

  const validatedCartItemId = idValidation.data
  if (!validatedCartItemId) {
    return { success: false, error: "Invalid cart item ID." }
  }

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
    console.error("Unexpected error in updateCartItemQuantity Server Action:", error)
    return { success: false, error: "An unexpected error occurred." }
  }
}

/**
 * Removes a specific item from the cart.
 */
export async function removeFromCart(
  cartItemId: string
): Promise<ActionResponse> {
  const idValidation = publicCartItemsInsertSchema.shape.id.safeParse(cartItemId)
  if (!idValidation.success) {
    return { success: false, error: "Invalid cart item ID." }
  }

  const validatedCartItemId = idValidation.data
  if (!validatedCartItemId) {
    return { success: false, error: "Invalid cart item ID." }
  }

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
