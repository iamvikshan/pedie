import { useMemo } from "react"
import { Breadcrumbs } from "@/app/(store)/_components/breadcrumbs"
import Script from "next/script"
import type { Json } from "@app-types/supabase"
import ProductDetailClient from "@/app/(store)/products/[slug]/_components/product-detail-client"
import { ProductDeepDive } from "@/app/(store)/products/[slug]/_components/product-deep-dive"
import { SimilarOffers } from "@/app/(store)/products/[slug]/_components/similar-offers"
import { CustomerReviews } from "@/app/(store)/products/[slug]/_components/customer-reviews"
import {
  breadcrumbJsonLd,
  safeJsonLd,
  getSeoHtml,
} from "@lib/seo/structuredData"
import {
  activeOfferAirlockSchema,
  siblingVariantAirlockSchema,
} from "@schemas/offers"
import { SITE_URL } from "@/config"
import { z } from "zod"
import type {
  PublicVwStorefrontPdpRow,
  PublicVwStorefrontOfferGridRow,
  PublicReviewsRow,
} from "@schemas/supazod"

type ProductPageLayoutProps = {
  product: PublicVwStorefrontPdpRow
  siblings: z.infer<typeof siblingVariantAirlockSchema>[]
  offers: z.infer<typeof activeOfferAirlockSchema>[]
  related: PublicVwStorefrontOfferGridRow[]
  reviews: PublicReviewsRow[]
  seoJsonLd: Record<string, unknown> | null
}

function buildBreadcrumbs(
  productName: string,
  categorySlug: string | null | undefined,
  categoryName: string | null | undefined,
) {
  const segments = []
  if (categorySlug) {
    segments.push({
      name: categoryName ?? "Shop",
      href: `/shop/${categorySlug}`,
    })
  }
  segments.push({ name: productName })
  return segments
}

type AttributeItem = {
  label: string
  value: unknown
}

function isAttributeItem(val: unknown): val is AttributeItem {
  return (
    val !== null &&
    typeof val === "object" &&
    "label" in val &&
    typeof (val as Record<string, unknown>).label === "string" &&
    "value" in val
  )
}

function buildSpecsRecord(attributes: unknown): Record<string, Json> {
  const specsRecord: Record<string, Json> = {}
  if (Array.isArray(attributes)) {
    for (const attr of attributes as unknown[]) {
      if (isAttributeItem(attr)) {
        specsRecord[attr.label] = attr.value as Json
      }
    }
  }
  return specsRecord
}

function buildReviewStats(
  reviews: PublicReviewsRow[],
  averageRating: number,
  totalReviews: number,
) {
  const histogram: { 1: number; 2: number; 3: number; 4: number; 5: number } = {
    5: 0,
    4: 0,
    3: 0,
    2: 0,
    1: 0,
  }
  reviews.forEach(r => {
    const rating = Math.round(r.rating)
    if (rating >= 1 && rating <= 5) {
      const star = rating as 1 | 2 | 3 | 4 | 5
      histogram[star] += 1
    }
  })

  return {
    averageRating,
    totalReviews,
    histogram,
  }
}

function getBreadcrumbJsonLdHtml(
  product: PublicVwStorefrontPdpRow,
  productName: string,
  SITE_URL: string,
) {
  return {
    __html: safeJsonLd(
      breadcrumbJsonLd([
        { name: "Shop", url: `${SITE_URL}/shop` },
        {
          name: product.category_name ?? "Products",
          url: product.category_slug
            ? `${SITE_URL}/shop/${product.category_slug}`
            : `${SITE_URL}/shop`,
        },
        {
          name: productName,
          url: `${SITE_URL}/products/${product.product_slug}`,
        },
      ]),
    ),
  }
}

export function ProductPageLayout({
  product,
  siblings,
  offers,
  related,
  reviews,
  seoJsonLd,
}: ProductPageLayoutProps) {
  const productName = `${product.brand_name ?? ""} ${product.product_name ?? ""}`

  const breadcrumbSegments = useMemo(
    () =>
      buildBreadcrumbs(
        productName,
        product.category_slug,
        product.category_name,
      ),
    [productName, product.category_slug, product.category_name],
  )

  const specsRecord = buildSpecsRecord(product.attributes)

  const totalReviews = product.total_reviews ?? 0
  const calculatedStats = buildReviewStats(
    reviews,
    product.average_rating ?? 0,
    totalReviews,
  )

  const seoHtml = getSeoHtml(seoJsonLd)

  return (
    <>
      {/* 1. SEO Payload */}
      {seoHtml && (
        <Script
          id={`product-jsonld-${product.product_id}`}
          type='application/ld+json'
          dangerouslySetInnerHTML={seoHtml}
        />
      )}
      <Script
        id={`breadcrumb-jsonld-${product.product_id}`}
        type='application/ld+json'
        dangerouslySetInnerHTML={getBreadcrumbJsonLdHtml(
          product,
          productName,
          SITE_URL,
        )}
      />

      <section className='pedie-container w-full'>
        {/* 2. Breadcrumbs */}
        <div className='mb-8'>
          <Breadcrumbs segments={breadcrumbSegments} />
        </div>

        {/* 3. The Interactive Hero Stage */}
        <ProductDetailClient
          product={product}
          siblings={siblings}
          offers={offers}
          siteUrl={SITE_URL}
        />

        {/* 4. The Below-the-Fold Details */}
        <div className='mt-10 md:mt-16 mb-10 md:mb-16'>
          <ProductDeepDive
            description={product.group_description ?? ""}
            specs={specsRecord}
          />
        </div>

        {/* 5. Cross-Sells & Social Proof */}
        <div className='space-y-10 md:space-y-16 mt-10 md:mt-16'>
          <SimilarOffers offers={related} />
          <CustomerReviews
            reviews={reviews}
            stats={calculatedStats}
            totalReviews={totalReviews}
          />
        </div>
      </section>
    </>
  )
}
