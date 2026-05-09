import type { ListingWithProduct } from '@app-types/product'
import { Badge } from '@components/ui/badge'
import { BaseCard } from '@components/ui/baseCard'
import { ConditionBadge } from '@components/ui/conditionBadge'
import { PriceDisplay } from '@components/ui/priceDisplay'
import { getCardPricing } from '@lib/pricing/cardPricing'
import { TbBrandWhatsapp, TbExternalLink, TbFlame } from 'react-icons/tb'

interface ProductCardProps {
  listing: ListingWithProduct
}

/**
 * Single-listing card. Thin wrapper over <BaseCard> that builds the badges
 * and feeds <PriceDisplay variant='card' />. Server component.
 *
 * SKU is intentionally NOT rendered on the card -- only on listing detail.
 */
export function ProductCard({ listing }: ProductCardProps) {
  if (!listing.product) return null

  const { product } = listing
  const productName = product.name
  const pricing = getCardPricing({
    price_kes: listing.price_kes,
    sale_price_kes: listing.sale_price_kes,
  })
  const imageUrl = listing.images?.[0] || product.images?.[0]
  const isAffiliate = listing.listing_type === 'affiliate' && listing.source_url
  const isReferral = listing.listing_type === 'referral'

  const href = isAffiliate ? listing.source_url! : `/listings/${listing.sku}`

  const topLeft = (
    <>
      {isAffiliate && (
        <Badge
          variant='default'
          size='lg'
          title='Sold by an external partner'
          className='glass gap-1 bg-pedie-surface/80 backdrop-blur-sm font-bold'
        >
          <TbExternalLink className='w-3.5 h-3.5' aria-hidden='true' />
          Partner
        </Badge>
      )}
      {isReferral && (
        <Badge
          variant='green'
          size='lg'
          title='Ask about this product on WhatsApp'
          className='glass gap-1 bg-pedie-green/20 backdrop-blur-sm font-bold'
        >
          <TbBrandWhatsapp className='w-3.5 h-3.5' aria-hidden='true' />
          Referral
        </Badge>
      )}
      {pricing.isSale ? (
        <Badge
          variant='discount'
          size='lg'
          className='glass gap-1 bg-pedie-discount/20 backdrop-blur-sm font-bold'
        >
          <TbFlame className='w-3.5 h-3.5' aria-hidden='true' />
          Flash Sale
        </Badge>
      ) : (
        !isAffiliate &&
        !isReferral && (
          <ConditionBadge condition={listing.condition} wrapper='glass' />
        )
      )}
    </>
  )

  const topRight = pricing.isSale ? (
    <ConditionBadge condition={listing.condition} variant='circle' />
  ) : null

  return (
    <BaseCard
      href={href}
      target={isAffiliate ? '_blank' : undefined}
      rel={isAffiliate ? 'noopener noreferrer' : undefined}
      ariaLabel={`View ${productName}`}
      image={imageUrl}
      imageAlt={productName}
      title={productName}
      badges={{ topLeft, topRight }}
      footer={<PriceDisplay variant='card' pricing={pricing} />}
    />
  )
}
