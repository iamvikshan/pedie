import { useMemo } from "react"
import { Badge } from "@/components/ui/badge"
import { formatPrice } from "@/lib/format"
import { ProductCard } from "@/app/(store)/_components/product-card"
import { IconFlame } from "@tabler/icons-react"
import type { PublicVwOfferCardsRow } from "@schemas/supazod"

export type CatalogCardProps = {
  row: PublicVwOfferCardsRow
  priority?: boolean
}

export function CatalogCard({ row, priority }: CatalogCardProps) {
  const name = row.product_name ?? ""
  // One scalar, not an array of one. The card view resolves the
  // offer → variant → product waterfall, so there is nothing left to pick.
  const imageUrl = row.image_url

  const href = `/products/${row.product_slug}`

  // A card is ONE offer, so it has one price. `price_min`/`price_max` still
  // exist but describe the whole (product, offer_type) group behind this card —
  // showing "From X" here would price a card against offers it does not
  // represent, which is the product-level card this grid replaced.
  const priceDisplay = row.sale_price ? formatPrice(row.sale_price) : ""
  const struck =
    row.discount_pct !== null && row.list_price
      ? formatPrice(row.list_price)
      : null

  const badges = useMemo(() => {
    // `badge_label` is the collection badge the DB composed, already carrying
    // its discount percentage where one applies. The client picks the tint from
    // `badge_kind`, a closed enum, and never reads the words.
    const badge = row.badge_label ? (
      <Badge variant='destructive' className='gap-1 font-bold'>
        <IconFlame className='size-3.5' aria-hidden='true' />
        {row.badge_label}
      </Badge>
    ) : null
    return { topRight: badge }
  }, [row.badge_label])

  return (
    <ProductCard
      href={href}
      ariaLabel={`View ${name}`}
      image={imageUrl}
      imageAlt={name}
      title={name}
      badges={badges}
      footer={
        <div className='flex flex-col gap-1'>
          <span className='text-sm sm:text-base font-extrabold text-primary font-mono'>
            {priceDisplay}
          </span>
          {struck !== null && (
            <span className='text-xs text-muted-foreground font-mono line-through'>
              {struck}
            </span>
          )}
        </div>
      }
      {...(priority !== undefined ? { priority } : {})}
    />
  )
}
