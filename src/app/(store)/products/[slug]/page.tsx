import { getProductFamilyBySlug, getRelatedListings } from '@data/products'
import { getPrimaryCategoryForProduct } from '@data/categories'
import { getProductReviews, getReviewStats } from '@data/reviews'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { formatKes } from '@lib/pricing'
import { ProductPageLayout } from '@components/listing/productPageLayout'

interface PageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params
  const productFamilyResult = await getProductFamilyBySlug(slug)

  if (!productFamilyResult) return { title: 'Product Not Found | Pedie' }

  const { product, representative, variantCount } = productFamilyResult
  const effectivePrice =
    representative.sale_price_kes ?? representative.price_kes

  return {
    title: `${product.brand.name} ${product.name} | Pedie`,
    description: `Buy ${product.brand.name} ${product.name} from ${formatKes(effectivePrice)} — ${variantCount} variants available`,
    openGraph: {
      title: `${product.brand.name} ${product.name}`,
      description: `From ${formatKes(effectivePrice)} — ${variantCount} options`,
      images: product.images?.[0] ? [product.images[0]] : undefined,
    },
  }
}

export default async function ProductPage({ params }: PageProps) {
  const { slug } = await params
  const productFamilyResult = await getProductFamilyBySlug(slug)

  if (!productFamilyResult) {
    return notFound()
  }

  const { product } = productFamilyResult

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
      initialListing={productFamilyResult.representative}
      primaryCategory={primaryCategory}
      relatedListings={relatedListings}
      reviews={reviews.data}
      reviewStats={reviewStats}
    />
  )
}
