import { SITE_URL } from "@/config"
import type { PublicVwStorefrontOfferGridRow } from "@app-types/supazod"
import { getStorefrontCategories } from "@data/categories"
import { getAllStorefrontOfferSlugs } from "@data/offers"
import type { MetadataRoute } from "next"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  let categories: Awaited<ReturnType<typeof getStorefrontCategories>> = []
  let offers: Awaited<ReturnType<typeof getAllStorefrontOfferSlugs>> = []
  try {
    const [fetchedOffers, fetchedCategories] = await Promise.all([
      getAllStorefrontOfferSlugs(),
      getStorefrontCategories(),
    ])
    offers = fetchedOffers
    categories = fetchedCategories
  } catch (error) {
    console.error("Failed to build dynamic sitemap routes", error)
  }

  // 1. Static Routes
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${SITE_URL}/shop`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    },
    {
      url: `${SITE_URL}/deals`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.8,
    },
  ]

  // 2. Active Category Slugs
  const categoryRoutes: MetadataRoute.Sitemap = categories.map(cat => ({
    url: `${SITE_URL}/shop/${cat.slug}`,
    lastModified: cat.updated_at ? new Date(cat.updated_at) : new Date(),
    changeFrequency: "weekly",
    priority: 0.7,
  }))

  // 3. Active Product (Variant) Slugs
  // Deduplicate products by product_slug
  const uniqueProductsMap = new Map<
    string,
    Pick<PublicVwStorefrontOfferGridRow, "product_slug" | "valid_from">
  >()
  for (const offer of offers) {
    if (offer.product_slug && !uniqueProductsMap.has(offer.product_slug)) {
      uniqueProductsMap.set(offer.product_slug, offer)
    }
  }

  const productRoutes: MetadataRoute.Sitemap = Array.from(
    uniqueProductsMap.values(),
  ).map(prod => ({
    url: `${SITE_URL}/products/${prod.product_slug}`,
    lastModified: prod.valid_from ? new Date(prod.valid_from) : new Date(),
    changeFrequency: "daily",
    priority: 0.6,
  }))

  return [...staticRoutes, ...categoryRoutes, ...productRoutes]
}
