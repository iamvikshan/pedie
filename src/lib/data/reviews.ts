import { createClient } from "@lib/supabase/server"
import { publicReviewsRowSchema } from "@app-types/supazod"
import { z } from "zod"

export async function getReviewsByProductGroup(
  productGroupId: string,
  limit = 10,
  offset = 0,
): Promise<{ data: z.infer<typeof publicReviewsRowSchema>[]; total: number }> {
  const supabase = await createClient()
  const { data, error, count } = await supabase
    .from("reviews")
    .select("*", { count: "exact" })
    .eq("product_group_id", productGroupId)
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1)

  if (error) {
    console.error("Error in getReviewsByProductGroup:", error)
    return { data: [], total: 0 }
  }

  try {
    return {
      data: z.array(publicReviewsRowSchema).parse(data),
      total: count ?? 0,
    }
  } catch (err) {
    console.error(
      `Parse error in getReviewsByProductGroup for ID ${productGroupId}:`,
      err,
    )
    return { data: [], total: 0 }
  }
}

export async function getStorefrontReviews(
  productGroupId: string,
): Promise<z.infer<typeof publicReviewsRowSchema>[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("reviews")
    .select("*")
    .eq("product_group_id", productGroupId)
    .order("created_at", { ascending: false })

  if (error) {
    console.error("Error in getStorefrontReviews:", error)
    return []
  }

  try {
    return z.array(publicReviewsRowSchema).parse(data)
  } catch (err) {
    console.error(
      `Parse error in getStorefrontReviews for group ${productGroupId}:`,
      err,
    )
    return []
  }
}

export async function getFeaturedReviews(): Promise<
  z.infer<typeof publicReviewsRowSchema>[]
> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("reviews")
    .select("*")
    .eq("rating", 5)
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .limit(3)

  if (error) {
    console.error("Error in getFeaturedReviews:", error)
    return []
  }

  try {
    return z.array(publicReviewsRowSchema).parse(data)
  } catch (err) {
    console.error("Parse error in getFeaturedReviews:", err)
    return []
  }
}
