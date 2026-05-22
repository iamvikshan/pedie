import { getProductFamilyBySlug, getRelatedListings } from '@data/products'
import { getPrimaryCategoryForProduct } from '@data/categories'
import { getProductReviews, getReviewStats } from '@data/reviews'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { formatKes } from '@/lib/pricing'
import { ProductPageLayout } from '@components/listing/productPageLayout'

interface PageProps {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ sku?: string }>
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps): Promise<Metadata> {
  const [{ slug }, { sku }] = await Promise.all([params, searchParams])
  const productFamilyResult = await getProductFamilyBySlug(slug)

  if (!productFamilyResult) return { title: 'Product Not Found | Pedie' }

  const { product, listings, representative } = productFamilyResult
  const currentListing = sku
    ? listings.find(l => l.sku === sku) || representative
    : representative
  const effectivePrice =
    currentListing.sale_price_kes ?? currentListing.price_kes

  return {
    title: `${product.brand.name} ${product.name} | Pedie`,
    description: `Buy ${product.brand.name} ${product.name} from ${formatKes(effectivePrice)} — ${listings.length} variants available`,
    openGraph: {
      title: `${product.brand.name} ${product.name}`,
      description: `From ${formatKes(effectivePrice)} — ${listings.length} options`,
      images: product.image?.[0] ? [product.image[0]] : undefined,
    },
  }
}

export default async function ProductPage({ params, searchParams }: PageProps) {
  const [{ slug }, { sku }] = await Promise.all([params, searchParams])
  const productFamilyResult = await getProductFamilyBySlug(slug)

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
