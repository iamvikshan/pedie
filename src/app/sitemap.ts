import { SITE_URL } from "@/config"
import { getStorefrontCategories } from "@data/categories"
import { getAllStorefrontProductSlugs } from "@data/offers"
import { createStaticClient } from "@lib/supabase/static"
import type { MetadataRoute } from "next"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticClient = createStaticClient()

  let categories: Awaited<ReturnType<typeof getStorefrontCategories>> = []
  let products: Awaited<ReturnType<typeof getAllStorefrontProductSlugs>> = []
  try {
    const [fetchedProducts, fetchedCategories] = await Promise.all([
      getAllStorefrontProductSlugs(staticClient),
      getStorefrontCategories(staticClient),
    ])
    products = fetchedProducts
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
    {
      url: `${SITE_URL}/search`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.5,
    },
  ]

  // 2. Active Category Slugs
  const categoryRoutes: MetadataRoute.Sitemap = categories.map(cat => ({
    url: `${SITE_URL}/shop/${cat.slug}`,
    lastModified: cat.updated_at ? new Date(cat.updated_at) : new Date(),
    changeFrequency: "weekly",
    priority: 0.7,
  }))

  // 3. Active Product Slugs
  const productRoutes: MetadataRoute.Sitemap = products.map(prod => ({
    url: `${SITE_URL}/products/${prod.product_slug}`,
    lastModified: new Date(),
    changeFrequency: "daily",
    priority: 0.6,
  }))

  return [...staticRoutes, ...categoryRoutes, ...productRoutes]
}
