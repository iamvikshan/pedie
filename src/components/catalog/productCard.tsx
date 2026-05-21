import type { ProductFamily } from '@app-types/product'
import { Badge } from '@components/ui/badge'
import { BaseCard } from '@components/ui/baseCard'
import { ConditionBadge } from '@components/ui/conditionBadge'
import { PriceDisplay } from '@components/ui/priceDisplay'
import { TbFlame } from 'react-icons/tb'

interface ProductCardProps {
  family: ProductFamily
}

export function ProductCard({ family }: ProductCardProps) {
  const { product, representative } = family
  if (!product || !representative) return null

  // Strict separation: products use their singular hero image
  const imageUrl = product.image || representative.images?.[0]

  const topLeft = representative.featured_deal ? (
    <Badge
      variant='discount'
      size='lg'
      className='glass gap-1 bg-error/20 font-bold backdrop-blur-sm'
    >
      <TbFlame className='h-3.5 w-3.5' aria-hidden='true' />
      Flash Sale
    </Badge>
  ) : (
    <ConditionBadge condition={representative.condition} wrapper='glass' />
  )

  const topRight = representative.featured_deal ? (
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
      footer={
        <PriceDisplay
          variant='card'
          effectivePriceKes={representative.effective_price_kes}
          originalPriceKes={representative.price_kes}
          discountPct={representative.discount_pct}
          isSale={representative.is_sale}
        />
      }
    />
  )
}
