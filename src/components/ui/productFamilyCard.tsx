import type { ProductFamily } from '@app-types/product'
import { Badge } from '@components/ui/badge'
import { BaseCard } from '@components/ui/baseCard'
import { ConditionBadge } from '@components/ui/conditionBadge'
import { PriceDisplay } from '@components/ui/priceDisplay'
import { getCardPricing } from '@lib/pricing/cardPricing'
import { TbFlame } from 'react-icons/tb'

interface ProductFamilyCardProps {
  family: ProductFamily
}

/**
 * Family-level card shown on /products listings. Thin wrapper over
 * <BaseCard> that uses the family's representative listing for pricing.
 * Server component.
 */
export function ProductFamilyCard({ family }: ProductFamilyCardProps) {
  const { product, representative } = family
  if (!product || !representative) return null

  const pricing = getCardPricing({
    price_kes: representative.price_kes,
    sale_price_kes: representative.sale_price_kes,
  })
  const imageUrl = representative.images?.[0] || product.images?.[0]

  const topLeft = pricing.isSale ? (
    <Badge
      variant='discount'
      size='lg'
      className='glass gap-1 bg-pedie-discount/20 backdrop-blur-sm font-bold'
    >
      <TbFlame className='w-3.5 h-3.5' aria-hidden='true' />
      Flash Sale
    </Badge>
  ) : (
    <ConditionBadge condition={representative.condition} wrapper='glass' />
  )

  const topRight = pricing.isSale ? (
    <ConditionBadge condition={representative.condition} variant='circle' />
  ) : null

  return (
    <BaseCard
      href={`/products/${product.slug}`}
      ariaLabel={`View ${product.name}`}
      image={imageUrl}
      imageAlt={product.name}
      title={product.name}
      badges={{ topLeft, topRight }}
      footer={<PriceDisplay variant='card' pricing={pricing} />}
    />
  )
}
