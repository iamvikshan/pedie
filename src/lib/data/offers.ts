import { createClient } from "@lib/supabase/server"
import {
  publicVwStorefrontOfferGridRowSchema,
  publicVwStorefrontPdpRowSchema,
} from "@app-types/supazod"
import { availableFiltersSchema } from "@app-types/ui/filters"
import type { Database } from "@app-types/supabase"
import { z } from "zod"

export async function getFilteredOffers(
  args: Database["public"]["Functions"]["get_filtered_offers"]["Args"],
): Promise<z.infer<typeof publicVwStorefrontOfferGridRowSchema>[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc("get_filtered_offers", args)

  if (error) {
    console.error("Error in getFilteredOffers:", error)
    return []
  }

  return z.array(publicVwStorefrontOfferGridRowSchema).parse(data)
}

export async function getFacetCounts(
  args: Database["public"]["Functions"]["get_facet_counts"]["Args"],
): Promise<z.infer<typeof availableFiltersSchema>> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc("get_facet_counts", args)

  if (error) {
    console.error("Error in getFacetCounts:", error)
    return {
      conditions: {},
      storages: {},
      colors: {},
      brands: {},
      categories: {},
      attributes: {},
      price_range: { min: 0, max: 0 },
      total: 0,
    }
  }

  return availableFiltersSchema.parse(data)
}

export async function getOfferBySku(
  sku: string,
): Promise<z.infer<typeof publicVwStorefrontPdpRowSchema> | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("vw_storefront_pdp")
    .select("*")
    .eq("sku", sku)
    .single()

  if (error) {
    console.error(`Error in getOfferBySku for SKU ${sku}:`, error)
    return null
  }

  return publicVwStorefrontPdpRowSchema.parse(data)
}

export async function getOfferById(
  id: string,
): Promise<z.infer<typeof publicVwStorefrontPdpRowSchema> | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("vw_storefront_pdp")
    .select("*")
    .eq("offer_id", id)
    .single()

  if (error) {
    console.error(`Error in getOfferById for ID ${id}:`, error)
    return null
  }

  return publicVwStorefrontPdpRowSchema.parse(data)
}

export async function getFeaturedOffers(
  limit = 10,
): Promise<z.infer<typeof publicVwStorefrontOfferGridRowSchema>[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("vw_storefront_offer_grid")
    .select("*")
    .or("featured_deal.eq.true,featured_override.eq.true")
    .limit(limit)

  if (error) {
    console.error("Error in getFeaturedOffers:", error)
    return []
  }

  return z.array(publicVwStorefrontOfferGridRowSchema).parse(data)
}

export async function getSaleOffers(
  limit = 10,
): Promise<z.infer<typeof publicVwStorefrontOfferGridRowSchema>[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("vw_storefront_offer_grid")
    .select("*")
    .eq("is_sale", true)
    .limit(limit)

  if (error) {
    console.error("Error in getSaleOffers:", error)
    return []
  }

  return z.array(publicVwStorefrontOfferGridRowSchema).parse(data)
}
