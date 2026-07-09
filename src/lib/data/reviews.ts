import {
  publicReviewsRowSchema,
  publicProfilesRowSchema,
  publicProductGroupsRowSchema,
} from "@app-types/supazod"
import { createClient } from "@lib/supabase/server"
import { z } from "zod"

export const socialProofReviewSchema = publicReviewsRowSchema
  .pick({
    id: true,
    body: true,
    rating: true,
  })
  .extend({
    profiles: publicProfilesRowSchema
      .pick({
        first_name: true,
        last_name: true,
      })
      .nullable(),
    product_groups: publicProductGroupsRowSchema
      .pick({
        name: true,
      })
      .nullable(),
  })

export type SocialProofReview = z.infer<typeof socialProofReviewSchema>

export async function getStorefrontReviews(
  productGroupId: string,
): Promise<z.infer<typeof publicReviewsRowSchema>[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("reviews")
    .select("*")
    .eq("product_group_id", productGroupId)
    .eq("status", "approved")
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

export async function getFeaturedReviews(): Promise<SocialProofReview[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("reviews")
    .select(
      "id, body, rating, profiles (first_name, last_name), product_groups (name)",
    )
    .eq("rating", 5)
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .limit(3)

  if (error) {
    console.error("Error in getFeaturedReviews:", error)
    return []
  }

  try {
    return z.array(socialProofReviewSchema).parse(data)
  } catch (err) {
    console.error("Parse error in getFeaturedReviews:", err)
    return []
  }
}
