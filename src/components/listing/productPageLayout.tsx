import { Breadcrumbs } from '@components/ui/breadcrumbs'
import Script from 'next/script'
import ProductDetailClient from '@components/listing/productDetailClient'
import { ProductDeepDive } from '@components/listing/productDeepDive'
import { SimilarListings } from '@components/listing/similarListings'
import { CustomerReviews } from '@components/listing/customerReviews'
import {
  productJsonLd,
  breadcrumbJsonLd,
  safeJsonLd,
} from '@lib/seo/structuredData'
import { SITE_URL } from '@/config'

import type { Listing } from '@app-types/product'
import type { ProductPageLayoutProps } from '@app-types/ui/components'

export function ProductPageLayout({
  product,
  family,
  initialListing,
  primaryCategory,
  relatedListings,
  reviews,
  reviewStats,
}: ProductPageLayoutProps) {
  const productName = `${product.brand.name} ${product.name}`

  const initialListingWithProduct: Listing = {
    ...initialListing,
    product,
  }

  // Ensure breadcrumb doesn't break if category data is missing
  const breadcrumbSegments = []
  if (primaryCategory?.slug) {
    breadcrumbSegments.push({
      name: primaryCategory.name,
      href: `/shop/${primaryCategory.slug}`,
    })
  }
  breadcrumbSegments.push({ name: productName })

  return (
    <>
      {/* 1. SEO Payload */}
      <Script
        id={`product-jsonld-${initialListing.id}`}
        type='application/ld+json'
        dangerouslySetInnerHTML={{
          // Uses the stitched object now
          __html: safeJsonLd(productJsonLd(initialListingWithProduct)),
        }}
      />
      <Script
        id={`breadcrumb-jsonld-${initialListing.id}`}
        type='application/ld+json'
        dangerouslySetInnerHTML={{
          __html: safeJsonLd(
            breadcrumbJsonLd([
              { name: 'Shop', url: `${SITE_URL}/shop` },
              {
                name: primaryCategory?.name || 'Products',
                url: primaryCategory?.slug
                  ? `${SITE_URL}/shop/${primaryCategory.slug}`
                  : `${SITE_URL}/collections`,
              },
              {
                name: productName,
                url: `${SITE_URL}/products/${product.slug}?sku=${initialListing.sku}`,
              },
            ])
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
          family={family}
          product={product}
          initialListing={initialListing}
          siteUrl={SITE_URL}
        />

        {/* 4. The Below-the-Fold Details */}
        <div className='mt-10 md:mt-16 mb-10 md:mb-16'>
          <ProductDeepDive
            description={product.description}
            specs={product.specs}
          />
        </div>

        {/* 5. Cross-Sells & Social Proof */}
        <div className='space-y-10 md:space-y-16 mt-10 md:mt-16'>
          <SimilarListings listings={relatedListings} />
          <CustomerReviews
            reviews={reviews}
            stats={reviewStats}
            totalReviews={reviewStats.totalReviews}
          />
        </div>
      </section>
    </>
  )
}
