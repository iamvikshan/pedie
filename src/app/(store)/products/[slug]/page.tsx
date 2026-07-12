import { ProductPageLayout } from "@/app/(store)/products/[slug]/_components/product-page-layout"
import { constructMetadata } from "@/lib/seo/metadata"
import { getCdnUrl } from "@/lib/utils/asset"
import type { ProductPageProps } from "@app-types/ui/navigation"
import { getRelatedStorefrontOffers, getStorefrontProduct } from "@data/offers"
import { getStorefrontReviews } from "@data/reviews"
import { getProductSeoJsonLd } from "@data/seo"
import {
  activeOfferAirlockSchema,
  siblingVariantAirlockSchema,
} from "@schemas/offers"
import type { Metadata } from "next"
import { notFound } from "next/navigation"

export async function generateMetadata({
  params,
  searchParams,
}: ProductPageProps): Promise<Metadata> {
  const [{ slug }] = await Promise.all([params, searchParams])
  const product = await getStorefrontProduct(slug)

  if (!product) {
    return constructMetadata({
      title: "Product Not Found",
      description: "The requested product does not exist.",
    })
  }

  const meta: {
    title?: string
    description?: string
    url?: string
    image?: string
  } = {}
  const titleVal = product.seo_title ?? product.product_name
  if (titleVal) {
    meta.title = titleVal
  }
  const descVal = product.seo_description ?? product.group_description
  if (descVal) {
    meta.description = descVal
  }
  meta.url = `/products/${product.product_slug}`
  meta.image = getCdnUrl(
    product.product_image ?? "products/generic/default.webp",
  )

  return constructMetadata(meta)
}

export default async function ProductPage({
  params,
  searchParams,
}: ProductPageProps) {
  const [{ slug }] = await Promise.all([params, searchParams])
  const product = await getStorefrontProduct(slug)

  if (!product) {
    return notFound()
  }

  // Parse the JSONB data from the PDP view
  const siblingsResult = siblingVariantAirlockSchema
    .array()
    .safeParse(product.sibling_variants)
  if (!siblingsResult.success) {
    throw new Error("Schema Validation Failed: " + siblingsResult.error.message)
  }
  const siblings = siblingsResult.data

  const offersResult = activeOfferAirlockSchema
    .array()
    .safeParse(product.active_offers)
  if (!offersResult.success) {
    throw new Error("Schema Validation Failed: " + offersResult.error.message)
  }
  const offers = offersResult.data

  // Fetch related offers, reviews, and SEO JSON-LD
  const [related, reviews, seoJsonLd] = await Promise.all([
    getRelatedStorefrontOffers(
      product.category_slug ?? "",
      product.product_slug ?? "",
    ),
    getStorefrontReviews(product.product_group_id ?? ""),
    getProductSeoJsonLd(slug),
  ])

  return (
    <ProductPageLayout
      product={product}
      siblings={siblings}
      offers={offers}
      related={related}
      reviews={reviews}
      seoJsonLd={seoJsonLd}
    />
  )
}
