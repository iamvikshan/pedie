import { Breadcrumbs } from '@components/ui/breadcrumbs'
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

// FIXED 1: Imported ListingWithProduct
import type {
  Listing,
  ProductFamily,
  ProductWithBrand,
  ListingWithProduct,
} from '@app-types/product'

// FIXED 2: Replace 'any' with actual types (Adjust these import paths if needed!)
import type { Category } from '@app-types/product'
import type { Review, ReviewStats } from '@/lib/data/reviews'

interface ProductPageLayoutProps {
  product: ProductWithBrand
  family: ProductFamily
  initialListing: Listing
  primaryCategory: Category | null
  relatedListings: ListingWithProduct[]
  reviews: Review[]
  reviewStats: ReviewStats
}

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

  const initialListingWithProduct: ListingWithProduct = {
    ...initialListing,
    product,
  }

  // Ensure breadcrumb doesn't break if category data is missing
  const breadcrumbSegments = []
  if (primaryCategory?.slug) {
    breadcrumbSegments.push({
      name: primaryCategory.name,
      href: `/collections/${primaryCategory.slug}`,
    })
  }
  breadcrumbSegments.push({ name: productName })

  return (
    <>
      {/* 1. SEO Payload */}
      <script
        type='application/ld+json'
        dangerouslySetInnerHTML={{
          // Uses the stitched object now
          __html: safeJsonLd(productJsonLd(initialListingWithProduct)),
        }}
      />
      <script
        type='application/ld+json'
        dangerouslySetInnerHTML={{
          __html: safeJsonLd(
            breadcrumbJsonLd([
              { name: 'Shop', url: `${SITE_URL}/shop` },
              {
                name: primaryCategory?.name || 'Products',
                url: primaryCategory?.slug
                  ? `${SITE_URL}/collections/${primaryCategory.slug}`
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

      <section className='pedie-container py-8 md:py-12'>
        {/* 2. Breadcrumbs */}
        <div className='mb-8'>
          <Breadcrumbs segments={breadcrumbSegments} />
        </div>

        {/* 3. The Interactive Hero Stage */}
        <ProductDetailClient
          family={family}
          product={product}
          initialListing={initialListing}
        />

        {/* 4. The Below-the-Fold Details */}
        <div className='mt-12 mb-16'>
          <ProductDeepDive
            description={product.description}
            keyFeatures={product.key_features}
            specs={product.specs}
          />
        </div>

        {/* 5. Cross-Sells & Social Proof */}
        <div className='space-y-12 mt-12'>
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
