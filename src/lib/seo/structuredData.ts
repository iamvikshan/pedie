import { SITE_NAME, SITE_URL, URLS } from "@/config"
import { getCdnUrl } from "@/lib/utils/asset"
import type {
  PublicCategoriesRow,
  PublicVwStorefrontPdpRow,
} from "@app-types/supazod"

/**
 * Safely serialize a JSON-LD object for embedding in a <script> tag.
 * Escapes sequences that could break out of the script context.
 */
export function safeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
}

export function productJsonLd(offer: PublicVwStorefrontPdpRow) {
  return {
    "@context": "https://schema.org" as const,
    "@type": "Product" as const,
    name: offer.product_name ?? "",
    description: `${offer.product_name ?? ""} - ${offer.condition ?? "excellent"} condition`,
    image: getCdnUrl(offer.offer_images?.[0]),
    sku: offer.sku ?? "",
    brand: {
      "@type": "Brand" as const,
      name: offer.brand_name ?? "Pedie",
    },
    offers: {
      "@type": "Offer" as const,
      url: `${SITE_URL}/products/${offer.product_group_slug ?? offer.sku ?? ""}`,
      priceCurrency: "KES",
      price: offer.checkout_price ?? 0,
      availability:
        offer.offer_status === "active"
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      itemCondition:
        offer.condition === "new"
          ? "https://schema.org/NewCondition"
          : offer.condition === "premium" || offer.condition === "excellent"
            ? "https://schema.org/RefurbishedCondition"
            : "https://schema.org/UsedCondition",
    },
  }
}

export function organizationJsonLd() {
  return {
    "@context": "https://schema.org" as const,
    "@type": "Organization" as const,
    name: SITE_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}/logo.png`,
    description:
      "Quality refurbished electronics in Kenya. Every device tested, graded, and backed by a 3-month warranty.",
    contactPoint: {
      "@type": "ContactPoint" as const,
      contactType: "customer service",
      availableLanguage: ["English", "Swahili"],
    },
    sameAs: Object.values(URLS.social),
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

export function collectionJsonLd(
  category: PublicCategoriesRow,
  offerCount: number,
) {
  return {
    "@context": "https://schema.org" as const,
    "@type": "CollectionPage" as const,
    name: category.name,
    description:
      category.description || `Browse ${category.name} at ${SITE_NAME}`,
    url: `${SITE_URL}/shop/${category.slug}`,
    numberOfItems: offerCount,
    isPartOf: {
      "@type": "WebSite" as const,
      name: SITE_NAME,
      url: SITE_URL,
    },
  }
}
