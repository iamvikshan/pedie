import type { ListingWithProduct } from '@app-types/product'
import { Badge } from '@components/ui/badge'
import { BaseCard } from '@components/ui/baseCard'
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

  const href = isAffiliate
    ? listing.source_url!
    : `/products/${listing.product.slug}?sku=${listing.sku}`

  const topLeft = (
    <>
      {isAffiliate && (
        <Badge
          variant='default'
          size='lg'
          title='Sold by an external partner'
          className='glass gap-1 bg-surface/80 font-bold'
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
          className='glass gap-1 bg-primary/20 font-bold'
        >
          <TbBrandWhatsapp className='h-3.5 w-3.5' aria-hidden='true' />
          Referral
        </Badge>
      )}
    </>
  )

  const topRight = listing.featured_deal ? (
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
      href={href}
      target={isAffiliate ? '_blank' : undefined}
      rel={isAffiliate ? 'noopener noreferrer' : undefined}
      ariaLabel={`View ${productName}`}
      image={imageUrl}
      imageAlt={productName}
      title={productName}
      badges={{ topLeft, topRight }}
      footer={<PriceDisplay variant='card' pricing={listing} />}
    />
  )
}
