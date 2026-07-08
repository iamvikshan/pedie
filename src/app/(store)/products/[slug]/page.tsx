import { getFamilyBySlug, getRelatedListings } from "@data/products"
import { getPrimaryCategoryForProduct } from "@data/categories"
import { getProductReviews, getReviewStats } from "@data/reviews"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { formatKes } from "@/lib/format/price"
import { ProductPageLayout } from "@/app/(store)/products/[slug]/_components/product-page-layout"
import type { ProductPageProps } from "@app-types/ui/navigation"
import { getCdnUrl } from "@/lib/utils/asset"

export async function generateMetadata({
  params,
  searchParams,
}: ProductPageProps): Promise<Metadata> {
  const [{ slug }, { sku }] = await Promise.all([params, searchParams])
  const productFamilyResult = await getFamilyBySlug(slug)

  if (!productFamilyResult) return { title: "Product Not Found | Pedie" }

  const { product, listings, representative } = productFamilyResult
  const currentListing = sku
    ? (listings.find(l => l.sku === sku) ?? representative)
    : representative
  const effectivePrice = currentListing.checkout_price

  const ogImageUrl = getCdnUrl(
    (currentListing as any).offer_images?.[0] ??
      (currentListing as any).images?.[0],
  )

  return {
    title: `${product.brand.name} ${product.name} | Pedie`,
    description: `Buy ${product.brand.name} ${product.name} from ${formatKes(effectivePrice)} — ${listings.length.toString()} variants available`,
    openGraph: {
      title: `${product.brand.name} ${product.name}`,
      description: `From ${formatKes(effectivePrice)} — ${listings.length.toString()} options`,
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
    ? (listings.find(l => l.sku === sku) ?? representative)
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
