import { createClient } from "@lib/supabase/server"
import { publicReviewsRowSchema } from "@app-types/supazod"
import { z } from "zod"

export async function getReviewsByProductGroup(
  productGroupId: string,
  limit = 10,
  offset = 0,
): Promise<z.infer<typeof publicReviewsRowSchema>[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("reviews")
    .select("*")
    .eq("product_group_id", productGroupId)
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1)

  if (error) {
    console.error("Error in getReviewsByProductGroup:", error)
    return []
  }

  try {
    return z.array(publicReviewsRowSchema).parse(data)
  } catch (err) {
    console.error(
      `Parse error in getReviewsByProductGroup for ID ${productGroupId}:`,
      err,
    )
    return []
  }
}
