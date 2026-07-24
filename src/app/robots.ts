import type { MetadataRoute } from "next"
import { CURRENT_ENV, SITE_URL } from "@/config"
import { isIndexableEnvironment } from "@/config/environment"

export default function robots(): MetadataRoute.Robots {
  if (!isIndexableEnvironment(CURRENT_ENV)) {
    return {
      rules: [{ userAgent: "*", disallow: "/" }],
    }
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/cart",
          "/checkout",
          "/account",
          "/admin/",
          "/api/",
          "/auth/",
          "/_next/",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
