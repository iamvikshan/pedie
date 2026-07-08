import { Breadcrumbs } from "@/app/(store)/_components/breadcrumbs"
import Script from "next/script"
import ProductDetailClient from "@/app/(store)/products/[slug]/_components/product-detail-client"
import { ProductDeepDive } from "@/app/(store)/products/[slug]/_components/product-deep-dive"
import { SimilarListings } from "@/app/(store)/products/[slug]/_components/similar-listings"
import { CustomerReviews } from "@/app/(store)/products/[slug]/_components/customer-reviews"
import {
  productVariantJsonLd,
  breadcrumbJsonLd,
  safeJsonLd,
  activeOfferAirlockSchema,
  siblingVariantAirlockSchema,
} from "@lib/seo/structuredData"
import { SITE_URL } from "@/config"
import { z } from "zod"
import type {
  PublicVwStorefrontPdpRow,
  PublicVwStorefrontOfferGridRow,
  PublicReviewsRow,
} from "@app-types/supazod"

type ProductPageLayoutProps = {
  product: PublicVwStorefrontPdpRow
  siblings: z.infer<typeof siblingVariantAirlockSchema>[]
  offers: z.infer<typeof activeOfferAirlockSchema>[]
  related: PublicVwStorefrontOfferGridRow[]
  reviews: PublicReviewsRow[]
}

export function ProductPageLayout({
  product,
  siblings,
  offers,
  related,
  reviews,
}: ProductPageLayoutProps) {
  const productName = `${product.brand_name ?? ""} ${product.product_name ?? ""}`

  // Ensure breadcrumb doesn't break if category data is missing
  const breadcrumbSegments = []
  if (product.category_slug) {
    breadcrumbSegments.push({
      name: product.category_name ?? "Shop",
      href: `/shop/${product.category_slug}`,
    })
  }
  breadcrumbSegments.push({ name: productName })

  // Construct specs flat record from attributes json
  const specsRecord: Record<string, any> = {}
  if (Array.isArray(product.attributes)) {
    for (const attr of product.attributes as any[]) {
      if (
        attr &&
        typeof attr === "object" &&
        "label" in attr &&
        "value" in attr
      ) {
        specsRecord[attr.label] = attr.value
      }
    }
  }

  // Calculate review stats on the fly
  const averageRating = product.average_rating ?? 0
  const totalReviews = product.total_reviews ?? 0

  const histogram = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
  reviews.forEach(r => {
    const rating = Math.round(r.rating) as 1 | 2 | 3 | 4 | 5
    if (rating >= 1 && rating <= 5) {
      histogram[rating]++
    }
  })

  const calculatedStats = {
    averageRating: averageRating,
    totalReviews: totalReviews,
    histogram,
  }

  return (
    <>
      {/* 1. SEO Payload */}
      <Script
        id={`product-jsonld-${product.product_id}`}
        type='application/ld+json'
        dangerouslySetInnerHTML={{
          __html: safeJsonLd(productVariantJsonLd(product)),
        }}
      />
      <Script
        id={`breadcrumb-jsonld-${product.product_id}`}
        type='application/ld+json'
        dangerouslySetInnerHTML={{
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
        }}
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
          <SimilarListings listings={related} />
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
