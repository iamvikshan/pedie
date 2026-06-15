import type { Listing, ProductFamily } from '@app-types/product'
import { Badge } from '@components/ui/badge'
import { ProductCard } from '@components/ui/productCard'
import { PriceDisplay } from '@components/ui/priceDisplay'
import { getDisplayPricing } from '@lib/pricing'
import { resolveItemImages } from '@/lib/utils/asset'
import { sanitizeUrl } from '@/lib/utils/url'
import { TbBrandWhatsapp, TbExternalLink, TbFlame } from 'react-icons/tb'

export type CatalogCardProps = {
  item: Listing | ProductFamily
  priority?: boolean
}

export function CatalogCard({ item, priority }: CatalogCardProps) {
  const isFamily = 'representative' in item
  const listing = isFamily ? item.representative : item
  const product = isFamily ? item.product : item.product

  if (!product || !listing) return null

  const ui = getDisplayPricing(listing)

  const productName = product.name

  // Prioritize specific SKU/listing image first, fallback to generic product image
  const imageUrl = resolveItemImages(listing, product)[0] ?? ''

  const safeSourceUrl = sanitizeUrl(listing.source_url)

  // Affiliate/Referral indicators (only for direct listings, families do not render outer partner links)
  const isAffiliate =
    !isFamily && listing.listing_type === 'affiliate' && !!safeSourceUrl
  const isReferral = !isFamily && listing.listing_type === 'referral'

  const href = isAffiliate
    ? safeSourceUrl
    : `/products/${product.slug}?sku=${listing.sku}`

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

  const topRight =
    ui.badgeType === 'flash_sale' ? (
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
    <ProductCard
      href={href}
      ariaLabel={`View ${productName}`}
      image={imageUrl}
      imageAlt={
        isFamily ? `Refurbished ${productName} product shot` : productName
      }
      title={productName}
      badges={{ topLeft, topRight }}
      footer={<PriceDisplay variant='card' pricing={listing} />}
      {...(isAffiliate ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      {...(priority !== undefined ? { priority } : {})}
    />
  )
}
