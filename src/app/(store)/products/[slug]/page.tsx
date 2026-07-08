import { getStorefrontProduct, getRelatedStorefrontOffers } from "@data/offers"
import { getStorefrontReviews } from "@data/reviews"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { ProductPageLayout } from "@/app/(store)/products/[slug]/_components/product-page-layout"
import type { ProductPageProps } from "@app-types/ui/navigation"
import { getCdnUrl } from "@/lib/utils/asset"
import {
  activeOfferAirlockSchema,
  siblingVariantAirlockSchema,
} from "@lib/seo/structuredData"
import { constructMetadata } from "@/lib/seo/metadata"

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
  const siblings = siblingVariantAirlockSchema
    .array()
    .parse(product.sibling_variants)
  const offers = activeOfferAirlockSchema.array().parse(product.active_offers)

  // Fetch related offers and reviews
  const [related, reviews] = await Promise.all([
    getRelatedStorefrontOffers(
      product.category_slug ?? "",
      product.product_slug ?? "",
    ),
    getStorefrontReviews(product.product_group_id ?? ""),
  ])

  return (
    <ProductPageLayout
      product={product}
      siblings={siblings}
      offers={offers}
      related={related}
      reviews={reviews}
    />
  )
}
