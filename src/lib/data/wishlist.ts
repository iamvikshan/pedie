import { createAdminClient } from '@lib/supabase/admin'

// 1. We explicitly define the shape we expect back from this complex join
export interface WishlistItem {
  id: string
  product_id: string
  user_id: string
  created_at: string
  product: {
    id: string
    name: string
    brand_id: string
    image: string | null
    brand: {
      name: string
      slug: string
    } | null
  } | null
}

export async function getWishlistByUser(
  userId: string
): Promise<WishlistItem[]> {
  const supabase = createAdminClient()

  // NOTE: If your table is plural, change 'wishlist' to 'wishlists' here!
  const { data, error } = await supabase
    .from('wishlist')
    .select(
      'id, product_id, user_id, created_at, product:products(id, name, brand_id, image, brand:brands(name, slug))'
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) {
    console.error(`Failed to fetch wishlist for user ${userId}:`, error.message)
    return []
  }

  // 2. Safe casting: We pass it through unknown first, entirely avoiding 'any'
  return (data ?? []) as unknown as WishlistItem[]
}

export async function addToWishlist(userId: string, productId: string) {
  const supabase = createAdminClient()

  const { data, error } = await supabase
    .from('wishlist')
    .upsert(
      { user_id: userId, product_id: productId },
      { onConflict: 'user_id,product_id' }
    )
    .select()
    .single()

  if (error) {
    console.error(`Failed to add to wishlist:`, error.message)
    return null
  }

  return data
}

export async function removeFromWishlist(userId: string, productId: string) {
  const supabase = createAdminClient()

  const { error } = await supabase
    .from('wishlist')
    .delete()
    .eq('user_id', userId)
    .eq('product_id', productId)

  if (error) {
    console.error(`Failed to remove from wishlist:`, error.message)
    return false
  }

  return true
}

export async function isInWishlist(userId: string, productId: string) {
  const supabase = createAdminClient()

  const { data, error } = await supabase
    .from('wishlist')
    .select('id')
    .eq('user_id', userId)
    .eq('product_id', productId)
    .maybeSingle()

  if (error) {
    console.error(`Failed to check wishlist for user ${userId}:`, error.message)
    return false
  }

  return !!data
}

export async function getWishlistProductIds(userId: string): Promise<string[]> {
  const supabase = createAdminClient()

  const { data, error } = await supabase
    .from('wishlist')
    .select('product_id')
    .eq('user_id', userId)

  if (error) {
    console.error(
      `Failed to fetch wishlist product IDs for user ${userId}:`,
      error.message
    )
    return []
  }

  // Safe casting
  const items = (data ?? []) as unknown as Array<{ product_id: string }>
  return items.map(item => item.product_id)
}
