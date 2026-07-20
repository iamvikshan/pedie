import { createClient } from "@lib/supabase/server"
import {
  publicVwProductSeoJsonldRowSchema,
  publicVwCategorySeoJsonldRowSchema,
  publicVwGlobalSeoJsonldRowSchema,
} from "@schemas/supazod"

export async function getProductSeoJsonLd(
  productSlug: string,
): Promise<Record<string, unknown> | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("vw_product_seo_jsonld")
    .select("jsonld")
    .eq("product_slug", productSlug)
    .maybeSingle()

  if (error) {
    console.error({
      action: "getProductSeoJsonLd",
      slug: productSlug,
      error: { code: error.code, message: error.message },
    })
    return null
  }

  if (!data) {
    return null
  }

  try {
    const parsed = publicVwProductSeoJsonldRowSchema
      .pick({ jsonld: true })
      .parse(data)
    return parsed.jsonld as Record<string, unknown>
  } catch (err) {
    console.error("Parse error in getProductSeoJsonLd:", err)
    return null
  }
}

export async function getCategorySeoJsonLd(
  categorySlug: string,
): Promise<Record<string, unknown> | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("vw_category_seo_jsonld")
    .select("jsonld")
    .eq("category_slug", categorySlug)
    .maybeSingle()

  if (error) {
    console.error("Error in getCategorySeoJsonLd:", error)
    return null
  }

  if (!data) {
    return null
  }

  try {
    const parsed = publicVwCategorySeoJsonldRowSchema
      .pick({ jsonld: true })
      .parse(data)
    return parsed.jsonld as Record<string, unknown>
  } catch (err) {
    console.error("Parse error in getCategorySeoJsonLd:", err)
    return null
  }
}

export async function getGlobalSeoJsonLd(): Promise<{
  organization_jsonld: Record<string, unknown> | null
  website_jsonld: Record<string, unknown> | null
} | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("vw_global_seo_jsonld")
    .select("organization_jsonld, website_jsonld")
    .maybeSingle()

  if (error) {
    console.error("Error in getGlobalSeoJsonLd:", error)
    return null
  }

  if (!data) {
    return null
  }

  try {
    const parsed = publicVwGlobalSeoJsonldRowSchema.parse(data)
    return {
      organization_jsonld: parsed.organization_jsonld as Record<
        string,
        unknown
      > | null,
      website_jsonld: parsed.website_jsonld as Record<string, unknown> | null,
    }
  } catch (err) {
    console.error("Parse error in getGlobalSeoJsonLd:", err)
    return null
  }
}
