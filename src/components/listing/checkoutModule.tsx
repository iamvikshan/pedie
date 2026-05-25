'use client'

import Image from 'next/image'
import { getDisplayPricing } from '@/lib/pricing'
import { PriceDisplay } from '@components/ui/priceDisplay'
import { AddToCart } from '@components/listing/addToCart'
import type { CheckoutModuleProps } from '@app-types/ui/components'
import { IncludesList } from './includesList'

export function CheckoutModule({
  layout,
  listing,
  warrantyMonths,
  isPreorder = false,
  siteUrl,
}: CheckoutModuleProps) {
  const { product } = listing
  const stickyPricing = getDisplayPricing(listing)
  const displayImages = listing.images?.length
    ? listing.images
    : product.image
      ? [product.image]
      : []

  // ==========================================
  // STATE A: The In-Page Buy Box (Desktop Only)
  // ==========================================
  if (layout === 'card') {
    return (
      <div className='flex flex-col bg-surface p-5 md:p-6 rounded-2xl md:rounded-3xl border border-border shadow-sm gap-5 md:gap-6'>
        <div className='hidden md:flex flex-col gap-2'>
          <h1 className='text-3xl font-extrabold tracking-tight text-ink md:text-4xl'>
            {product.name}
          </h1>
          <span className='text-sm font-semibold text-ink-muted capitalize tracking-wide'>
            {listing.storage} • {listing.color} • {listing.condition}
          </span>
        </div>

        <div className='pt-2'>
          <PriceDisplay
            variant='detail'
            pricing={listing}
            isPreorder={isPreorder}
          />
        </div>

        <div className='flex flex-col gap-4 pt-2'>
          <AddToCart listing={listing} siteUrl={siteUrl} />

          {/* THE NEW DYNAMIC INCLUDES LIST */}
          <IncludesList
            includes={listing.includes}
            warrantyMonths={warrantyMonths}
          />
        </div>
      </div>
    )
  }

  // ==========================================
  // STATE B & C: The Sticky Bar / Mobile Dock
  // ==========================================
  return (
    <div className='pedie-container py-3 pb-safe md:py-0 md:h-20 flex items-center justify-between'>
      <div className='hidden md:flex items-center gap-4'>
        {displayImages[0] && (
          <div className='h-12 w-12 relative rounded-lg bg-white overflow-hidden border border-border/50 shrink-0'>
            <Image
              src={displayImages[0]}
              alt={product.name}
              fill
              sizes='48px'
              className='object-contain p-1'
            />
          </div>
        )}
        <div className='flex flex-col'>
          <span className='font-bold text-ink truncate max-w-[200px] lg:max-w-[300px]'>
            {product.brand.name} {product.name}
          </span>
          <span className='text-xs font-medium text-ink-muted capitalize'>
            {listing.storage} • {listing.color} • {listing.condition}
          </span>
        </div>
      </div>

      <div className='flex items-center justify-between md:justify-end gap-4 w-full md:w-auto'>
        <div className='flex flex-col items-start md:items-end'>
          <div className='flex items-end gap-2'>
            {stickyPricing.strikethroughPrice && (
              <span className='text-sm font-medium text-ink-muted line-through decoration-ink-muted/50 mb-1'>
                KES {stickyPricing.strikethroughPrice.toLocaleString()}
              </span>
            )}
            <span className='text-2xl md:text-[28px] leading-none font-black tracking-tighter text-ink font-mono'>
              KES {stickyPricing.displayPrice.toLocaleString()}
            </span>
          </div>
          {stickyPricing.badgeText && (
            <span
              className={`text-[10px] md:text-xs font-bold uppercase tracking-widest mt-0.5 ${
                stickyPricing.badgeType === 'flash_sale' ||
                stickyPricing.badgeType === 'deal'
                  ? 'text-error'
                  : 'text-success'
              }`}
            >
              {stickyPricing.badgeText}
            </span>
          )}
        </div>
        <div className='flex items-center gap-3 shrink-0'>
          <AddToCart listing={listing} siteUrl={siteUrl} />
        </div>
      </div>
    </div>
  )
}
