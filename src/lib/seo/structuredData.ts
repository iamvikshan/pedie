import React from "react"
import { SITE_NAME, SITE_URL } from "@/config"
import { getCdnUrl } from "@/lib/utils/asset"
import { z } from "zod"
import {
  publicOffersRowSchema,
  publicProductsRowSchema,
} from "@app-types/supazod"
import type { PublicVwStorefrontPdpRow } from "@app-types/supazod"

export function safeJsonLd(data: Record<string, unknown>) {
  const jsonString = JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
  return React.createElement("script", {
    type: "application/ld+json",
    dangerouslySetInnerHTML: { __html: jsonString },
  })
}

export function mapConditionToSchemaOrg(condition: string): string {
  switch (condition) {
    case "new":
      return "https://schema.org/NewCondition"
    case "premium":
    case "excellent":
    case "good":
      return "https://schema.org/RefurbishedCondition"
    case "acceptable":
      return "https://schema.org/UsedCondition"
    case "for_parts":
      return "https://schema.org/DamagedCondition"
    default:
      return "https://schema.org/UsedCondition"
  }
}

export const activeOfferAirlockSchema = publicOffersRowSchema
  .pick({
    sku: true,
    condition: true,
    battery_health: true,
    checkout_price: true,
    retail_price: true,
    sale_price: true,
    is_sale: true,
    images: true,
    notes: true,
    includes: true,
  })
  .extend({
    offer_id: publicOffersRowSchema.shape.id,
    inventory_level: publicOffersRowSchema.shape.quantity,
  })

export const siblingVariantAirlockSchema = publicProductsRowSchema
  .pick({
    slug: true,
    storage: true,
    color: true,
    image: true,
  })
  .extend({
    product_id: publicProductsRowSchema.shape.id,
    color_hex: z.string().nullable(),
    is_light: z.boolean().nullable().optional(),
    min_price: z.number().nullable(),
  })

export function productVariantJsonLd(product: PublicVwStorefrontPdpRow) {
  const parseResult = z
    .array(activeOfferAirlockSchema)
    .safeParse(product.active_offers)
  const activeOffers = parseResult.success ? parseResult.data : []

  const cheapest = activeOffers[0]
  const sku = cheapest ? cheapest.sku : ""

  return {
    "@context": "https://schema.org" as const,
    "@type": "Product" as const,
    name: product.seo_title ?? product.product_name ?? "",
    description: product.seo_description ?? product.group_description ?? "",
    sku: sku,
    brand: {
      "@type": "Brand" as const,
      name: product.brand_name ?? "Pedie",
    },
    color: product.color ?? "",
    image: getCdnUrl(product.product_image ?? "products/generic/default.webp"),
    offers: activeOffers.map(o => ({
      "@type": "Offer" as const,
      url: `${SITE_URL}/products/${product.product_slug}?sku=${o.sku}`,
      priceCurrency: "KES",
      price: o.checkout_price,
      itemCondition: mapConditionToSchemaOrg(o.condition),
      availability:
        o.inventory_level > 0
          ? ("https://schema.org/InStock" as const)
          : ("https://schema.org/OutOfStock" as const),
    })),
  }
}

export function websiteJsonLd() {
  return {
    "@context": "https://schema.org" as const,
    "@type": "WebSite" as const,
    name: SITE_NAME,
    url: SITE_URL,
    potentialAction: {
      "@type": "SearchAction" as const,
      target: {
        "@type": "EntryPoint" as const,
        urlTemplate: `${SITE_URL}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  }
}

export function breadcrumbJsonLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org" as const,
    "@type": "BreadcrumbList" as const,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem" as const,
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  }
}
