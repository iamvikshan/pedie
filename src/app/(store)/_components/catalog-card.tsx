import { useMemo } from "react"
import { Badge } from "@/components/ui/badge"
import { formatPrice } from "@/lib/format"
import { ProductCard } from "@/app/(store)/_components/product-card"
import { IconFlame } from "@tabler/icons-react"
import type { PublicVwStorefrontPlpRow } from "@schemas/supazod"

export type CatalogCardProps = {
  row: PublicVwStorefrontPlpRow
  priority?: boolean
}

export function CatalogCard({ row, priority }: CatalogCardProps) {
  const name = row.product_name ?? ""
  const imageUrl = row.product_images?.[0] ?? null

  const href = `/products/${row.product_slug}`

  const formattedMin = row.price_min ? formatPrice(row.price_min) : ""
  const formattedMax = row.price_max ? formatPrice(row.price_max) : ""
  const priceDisplay =
    row.price_min === row.price_max
      ? row.price_min
        ? formatPrice(row.price_min)
        : ""
      : row.price_min
        ? `From ${formatPrice(row.price_min)}`
        : ""

  const badges = useMemo(() => {
    const badge = row.discount_badge ? (
      <Badge variant='destructive' className='gap-1 font-bold'>
        <IconFlame className='size-3.5' aria-hidden='true' />
        {row.discount_badge}
      </Badge>
    ) : null
    return { topRight: badge }
  }, [row.discount_badge])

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
          {row.price_min !== row.price_max && (
            <span className='text-xs text-muted-foreground font-mono'>
              Range: {formattedMin} - {formattedMax}
            </span>
          )}
        </div>
      }
      {...(priority !== undefined ? { priority } : {})}
    />
  )
}
