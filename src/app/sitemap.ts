import type { MetadataRoute } from "next"
import { createClient } from "@lib/supabase/server"
import { SITE_URL } from "@/config"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = await createClient()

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
  const { data: categories } = await supabase
    .from("categories")
    .select("slug")
    .eq("is_active", true)

  const categoryRoutes: MetadataRoute.Sitemap = (categories ?? []).map(cat => ({
    url: `${SITE_URL}/shop/${cat.slug}`,
    lastModified: new Date(),
    changeFrequency: "weekly",
    priority: 0.7,
  }))

  // 3. Active Product (Variant) Slugs
  const { data: products } = await supabase
    .from("products")
    .select("slug")
    .eq("is_active", true)

  const productRoutes: MetadataRoute.Sitemap = (products ?? []).map(prod => ({
    url: `${SITE_URL}/products/${prod.slug}`,
    lastModified: new Date(),
    changeFrequency: "daily",
    priority: 0.6,
  }))

  return [...staticRoutes, ...categoryRoutes, ...productRoutes]
}
