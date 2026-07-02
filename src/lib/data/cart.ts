import { createClient } from "@lib/supabase/server"
import {
  publicCartsRowSchema,
  publicVwStorefrontCartItemsRowSchema,
} from "@app-types/supazod"
import { z } from "zod"

export async function getCart(cartId: string): Promise<{
  cart: z.infer<typeof publicCartsRowSchema>
  items: z.infer<typeof publicVwStorefrontCartItemsRowSchema>[]
} | null> {
  const supabase = await createClient()

  const [cartRes, itemsRes] = await Promise.all([
    supabase.from("carts").select("*").eq("id", cartId).single(),
    supabase.from("vw_storefront_cart_items").select("*").eq("cart_id", cartId),
  ])

  if (cartRes.error || itemsRes.error) {
    console.error("Error fetching cart data:", {
      cartError: cartRes.error,
      itemsError: itemsRes.error,
    })
    return null
  }

  try {
    return {
      cart: publicCartsRowSchema.parse(cartRes.data),
      items: z
        .array(publicVwStorefrontCartItemsRowSchema)
        .parse(itemsRes.data || []),
    }
  } catch (err) {
    console.error("Schema validation error inside getCart:", err)
    return null
  }
}

export async function getCartBySessionId(sessionId: string): Promise<{
  cart: z.infer<typeof publicCartsRowSchema>
  items: z.infer<typeof publicVwStorefrontCartItemsRowSchema>[]
} | null> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("carts")
    .select("id")
    .eq("sid", sessionId)
    .eq("status", "active")
    .single()

  if (error || !data) {
    return null
  }

  return getCart(data.id)
}

export async function getCartByUserId(userId: string): Promise<{
  cart: z.infer<typeof publicCartsRowSchema>
  items: z.infer<typeof publicVwStorefrontCartItemsRowSchema>[]
} | null> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("carts")
    .select("id")
    .eq("person_id", userId)
    .eq("status", "active")
    .single()

  if (error || !data) {
    return null
  }

  return getCart(data.id)
}
