import type { ProductFamily } from '@app-types/product'
import { Badge } from '@components/ui/badge'
import { BaseCard } from '@components/ui/baseCard'
import { PriceDisplay } from '@components/ui/priceDisplay'
import { TbFlame } from 'react-icons/tb'

interface ListingFamilyCardProps {
  family: ProductFamily
}

export function ListingFamilyCard({ family }: ListingFamilyCardProps) {
  const { product, representative } = family
  if (!product || !representative) return null

  // Products use their singular hero image
  const imageUrl = product.image || representative.images?.[0]

  // Only the urgent Flash Sale marketing badge is worth attention on the catalog overlay
  const topRight = representative.featured_deal ? (
    <Badge
      variant='discount'
      size='lg'
      className='glass gap-1 bg-error/20 font-bold'
    >
      <TbFlame className='h-3.5 w-3.5' aria-hidden='true' />
      Flash Sale
    </Badge>
  ) : null

  return (
    <BaseCard
      href={`/products/${product.slug}?sku=${representative.sku}`}
      ariaLabel={`View ${product.name}`}
      image={imageUrl}
      imageAlt={`Refurbished ${product.name} product shot`}
      title={product.name}
      badges={{ topRight }}
      footer={<PriceDisplay variant='card' pricing={representative} />}
    />
  )
}
