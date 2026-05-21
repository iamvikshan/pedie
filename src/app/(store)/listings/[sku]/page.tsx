import { getListingBySku } from '@data/listings'
import { getProductFamilyBySlug, getRelatedListings } from '@data/products'
import { getPrimaryCategoryForProduct } from '@data/categories'
import { getProductReviews, getReviewStats } from '@data/reviews'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { formatKes } from '@/lib/pricing'
import { ProductPageLayout } from '@components/listing/productPageLayout'

interface PageProps {
  params: Promise<{ sku: string }>
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { sku } = await params
  const listing = await getListingBySku(sku)

  if (!listing) return { title: 'Listing Not Found | Pedie' }

  const allImages = [
    ...(listing.images || []),
    ...(listing.product.image ? [listing.product.image] : []),
  ].filter(Boolean)
  const effectivePrice = listing.sale_price_kes ?? listing.price_kes

  return {
    title: `${listing.product.brand.name} ${listing.product.name} - ${listing.sku}`,
    description: `Buy ${listing.product.brand.name} ${listing.product.name} (${listing.condition}) for ${formatKes(effectivePrice)}`,
    openGraph: {
      title: `${listing.product.brand.name} ${listing.product.name}`,
      description: `${listing.condition} condition - ${formatKes(effectivePrice)}`,
      images: allImages.length > 0 ? [allImages[0]] : undefined,
    },
  }
}

export default async function ListingPage({ params }: PageProps) {
  const { sku } = await params
  const listing = await getListingBySku(sku)

  if (!listing) {
    return notFound()
  }

  const { product } = listing

  // Parallel fetch for maximum speed
  const [relatedListings, primaryCategory, reviews, reviewStats, family] =
    await Promise.all([
      getRelatedListings(product.id),
      getPrimaryCategoryForProduct(product.id),
      getProductReviews(product.id, { page: 1, perPage: 5 }),
      getReviewStats(product.id),
      getProductFamilyBySlug(product.slug),
    ])

  if (!family) return notFound()

  return (
    <ProductPageLayout
      product={product}
      family={family}
      initialListing={listing}
      primaryCategory={primaryCategory}
      relatedListings={relatedListings}
      reviews={reviews.data}
      reviewStats={reviewStats}
    />
  )
}
