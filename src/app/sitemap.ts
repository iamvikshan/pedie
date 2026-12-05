import { SITE_URL } from "@/config"
import { getStorefrontCategories } from "@data/categories"
import { getStorefrontCollections } from "@data/collections"
import { getAllStorefrontProductSlugs } from "@data/offers"
import { createStaticClient } from "@lib/supabase/static"
import type { MetadataRoute } from "next"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticClient = createStaticClient()

  let categories: Awaited<ReturnType<typeof getStorefrontCategories>> = []
  let collections: Awaited<ReturnType<typeof getStorefrontCollections>> = []
  let products: Awaited<ReturnType<typeof getAllStorefrontProductSlugs>> = []
  try {
    const [fetchedProducts, fetchedCategories, fetchedCollections] =
      await Promise.all([
        getAllStorefrontProductSlugs(staticClient),
        getStorefrontCategories(staticClient),
        getStorefrontCollections(staticClient),
      ])
    products = fetchedProducts
    categories = fetchedCategories
    collections = fetchedCollections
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

  // 3. Active collection slugs. A TIMED collection changes often, so it gets a
  //    daily cadence. Timing is a live `ends_at` window rather than a type: a
  //    flash sale is a curated set with an end date, not a membership rule.
  const collectionRoutes: MetadataRoute.Sitemap = collections.map(col => ({
    url: `${SITE_URL}/shop/collection/${col.slug}`,
    lastModified: col.updated_at ? new Date(col.updated_at) : new Date(),
    changeFrequency: col.has_timer ? "daily" : "weekly",
    priority: 0.7,
  }))

  // 4. Active Product Slugs
  const productRoutes: MetadataRoute.Sitemap = products.map(prod => ({
    url: `${SITE_URL}/products/${prod.product_slug}`,
    lastModified: new Date(),
    changeFrequency: "daily",
    priority: 0.6,
  }))

  return [
    ...staticRoutes,
    ...categoryRoutes,
    ...collectionRoutes,
    ...productRoutes,
  ]
}
