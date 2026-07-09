import { useMemo } from "react"
import { Badge } from "@components/ui/badge"
import { ProductCard } from "@/app/(store)/_components/product-card"
import { PriceDisplay } from "@/app/(store)/_components/price-display"
import { getCdnUrl } from "@/lib/utils/asset"
import { TbFlame } from "react-icons/tb"
import type { PublicVwStorefrontOfferGridRow } from "@app-types/supazod"

export type CatalogCardProps = {
  row: PublicVwStorefrontOfferGridRow
  priority?: boolean
}

export function CatalogCard({ row, priority }: CatalogCardProps) {
  const productName = row.product_name ?? ""

  // Prioritize specific SKU/offer image first, fallback to generic product image
  const imageUrl = row.offer_images?.[0] ? getCdnUrl(row.offer_images[0]) : null

  const href = `/products/${row.product_slug}?condition=${row.condition}`

  const isSale = row.discount_pct !== null && row.discount_pct > 0

  const badges = useMemo(() => {
    const topRight = isSale ? (
      <Badge
        variant='discount'
        size='lg'
        className='glass gap-1 bg-error/20 font-bold'
      >
        <TbFlame className='h-3.5 w-3.5' aria-hidden='true' />
        Sale
      </Badge>
    ) : null
    return { topLeft: null, topRight }
  }, [isSale])

  return (
    <ProductCard
      href={href}
      ariaLabel={`View ${productName}`}
      image={imageUrl}
      imageAlt={productName}
      title={productName}
      badges={badges}
      footer={<PriceDisplay variant='card' row={row} />}
      {...(priority !== undefined ? { priority } : {})}
    />
  )
}
