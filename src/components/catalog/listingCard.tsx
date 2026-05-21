import type { ListingWithProduct } from '@app-types/product'
import { Badge } from '@components/ui/badge'
import { BaseCard } from '@components/ui/baseCard'
import { ConditionBadge } from '@components/ui/conditionBadge'
import { PriceDisplay } from '@components/ui/priceDisplay'
import { TbBrandWhatsapp, TbExternalLink, TbFlame } from 'react-icons/tb'

interface ListingCardProps {
  listing: ListingWithProduct
}

export function ListingCard({ listing }: ListingCardProps) {
  if (!listing.product) return null

  const { product } = listing
  const productName = product.name

  // Strict separation: listings use their own gallery array first, fallback to product hero
  const imageUrl = listing.images?.[0] || product.image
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
          className='glass gap-1 bg-surface/80 font-bold backdrop-blur-sm'
        >
          <TbExternalLink className='h-3.5 w-3.5' aria-hidden='true' />
          Partner
        </Badge>
      )}
      {isReferral && (
        <Badge
          variant='green'
          size='lg'
          title='Ask about this product on WhatsApp'
          className='glass gap-1 bg-primary/20 font-bold backdrop-blur-sm'
        >
          <TbBrandWhatsapp className='h-3.5 w-3.5' aria-hidden='true' />
          Referral
        </Badge>
      )}
      {/* V2.1 Architecture: featured_deal dictates the Flash Sale badge */}
      {listing.featured_deal ? (
        <Badge
          variant='discount'
          size='lg'
          className='glass gap-1 bg-error/20 font-bold backdrop-blur-sm'
        >
          <TbFlame className='h-3.5 w-3.5' aria-hidden='true' />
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

  const topRight = listing.featured_deal ? (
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
      footer={
        <PriceDisplay
          variant='card'
          effectivePriceKes={listing.effective_price_kes}
          originalPriceKes={listing.price_kes}
          discountPct={listing.discount_pct}
          isSale={listing.is_sale}
        />
      }
    />
  )
}
