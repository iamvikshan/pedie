import { getFamilyBySlug, getRelatedListings } from '@data/products'
import { getPrimaryCategoryForProduct } from '@data/categories'
import { getProductReviews, getReviewStats } from '@data/reviews'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { formatKes } from '@/lib/pricing'
import { ProductPageLayout } from '@components/listing/productPageLayout'
import type { ProductPageProps } from '@app-types/ui/navigation'
import { resolveItemImages } from '@/lib/utils/asset'

export async function generateMetadata({
  params,
  searchParams,
}: ProductPageProps): Promise<Metadata> {
  const [{ slug }, { sku }] = await Promise.all([params, searchParams])
  const productFamilyResult = await getFamilyBySlug(slug)

  if (!productFamilyResult) return { title: 'Product Not Found | Pedie' }

  const { product, listings, representative } = productFamilyResult
  const currentListing = sku
    ? listings.find(l => l.sku === sku) || representative
    : representative
  const effectivePrice =
    currentListing.sale_price_kes ?? currentListing.price_kes

  const ogImageUrl = resolveItemImages(currentListing, product)[0]

  return {
    title: `${product.brand.name} ${product.name} | Pedie`,
    description: `Buy ${product.brand.name} ${product.name} from ${formatKes(effectivePrice)} — ${listings.length} variants available`,
    openGraph: {
      title: `${product.brand.name} ${product.name}`,
      description: `From ${formatKes(effectivePrice)} — ${listings.length} options`,
      images: ogImageUrl ? [ogImageUrl] : undefined,
    },
  }
}

export default async function ProductPage({
  params,
  searchParams,
}: ProductPageProps) {
  const [{ slug }, { sku }] = await Promise.all([params, searchParams])
  const productFamilyResult = await getFamilyBySlug(slug)

  if (!productFamilyResult) {
    return notFound()
  }

  const { product, listings, representative } = productFamilyResult
  const initialListing = sku
    ? listings.find(l => l.sku === sku) || representative
    : representative

  // Parallel fetch for maximum speed
  const [relatedListings, primaryCategory, reviews, reviewStats] =
    await Promise.all([
      getRelatedListings(product.id),
      getPrimaryCategoryForProduct(product.id),
      getProductReviews(product.id, { page: 1, perPage: 5 }),
      getReviewStats(product.id),
    ])

  return (
    <ProductPageLayout
      product={product}
      family={productFamilyResult}
      initialListing={initialListing}
      primaryCategory={primaryCategory}
      relatedListings={relatedListings}
      reviews={reviews.data}
      reviewStats={reviewStats}
    />
  )
}
