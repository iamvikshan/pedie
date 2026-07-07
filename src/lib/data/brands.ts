import { createClient } from "@lib/supabase/server"
import { publicBrandsRowSchema } from "@app-types/supazod"
import { z } from "zod"

export async function getBrands(): Promise<
  z.infer<typeof publicBrandsRowSchema>[]
> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("brands")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true })

  if (error) {
    console.error("Error in getBrands:", error)
    return []
  }

  try {
    return z.array(publicBrandsRowSchema).parse(data)
  } catch (err) {
    console.error("Parse error in getBrands:", err)
    return []
  }
}

export async function getTopHeaderBrands(
  limit: number = 6,
): Promise<z.infer<typeof publicBrandsRowSchema>[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc("get_top_brands", {
    limit_count: limit,
  })

  if (error) {
    console.error("Error in getTopHeaderBrands:", error)
    return []
  }

  try {
    return z.array(publicBrandsRowSchema).parse(data)
  } catch (err) {
    console.error("Parse error in getTopHeaderBrands:", err)
    return []
  }
}
