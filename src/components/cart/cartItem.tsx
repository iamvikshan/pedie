'use client'

import type { ListingWithProduct } from '@app-types/product'
import { ConditionBadge } from '@components/ui/conditionBadge'
import { formatKes } from '@/lib/pricing'
import { useCartStore } from '@lib/cart/store'
import Image from 'next/image'
import { TbPhoto, TbTrash } from 'react-icons/tb'

interface CartItemProps {
  listing: ListingWithProduct
}

export function CartItem({ listing }: CartItemProps) {
  const removeListing = useCartStore(s => s.removeListing)
  const { product } = listing
  const productName = `${product.brand.name} ${product.name}`
  const imageUrl = listing.images?.[0] || product.image?.[0]

  return (
    <div className='group relative flex items-center gap-4 rounded-3xl border border-border/50 bg-surface p-3 transition-all hover:border-border hover:shadow-sm'>
      {/* Pedie 2.0 Image Squircle */}
      <div className='relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-2xl bg-surface-variant/50 p-2'>
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={`Refurbished ${productName} in cart`}
            fill
            className='object-contain p-1 mix-blend-multiply dark:mix-blend-normal transition-transform duration-500 group-hover:scale-110'
            sizes='72px'
          />
        ) : (
          <div className='flex h-full w-full items-center justify-center text-ink-muted/50'>
            <TbPhoto className='h-6 w-6' aria-hidden='true' />
          </div>
        )}
      </div>

      {/* Details Stack */}
      <div className='flex flex-1 flex-col justify-center gap-1.5'>
        <h3 className='line-clamp-1 text-sm font-bold text-ink transition-colors group-hover:text-primary'>
          {productName}
        </h3>

        {/* Pills / Badges */}
        <div className='flex flex-wrap items-center gap-1.5'>
          <ConditionBadge condition={listing.condition} variant='circle' />

          {(listing.storage || listing.color) && (
            <span className='flex h-6 items-center rounded-full border border-border/50 bg-surface-variant px-2.5 text-[10px] font-medium text-ink-muted'>
              {[listing.storage, listing.color].filter(Boolean).join(' • ')}
            </span>
          )}

          {listing.listing_type === 'preorder' && (
            <span className='flex h-6 items-center rounded-full bg-warning/10 px-2.5 text-[10px] font-bold text-warning-dark'>
              Preorder
            </span>
          )}
        </div>
      </div>

      {/* Price & Action Stack */}
      <div className='flex flex-col items-end gap-2 pr-1'>
        <div className='flex flex-col items-end leading-none'>
          <span className='text-sm font-extrabold text-ink font-mono'>
            {formatKes(listing.sale_price_kes ?? listing.price_kes)}
          </span>
          {listing.sale_price_kes != null &&
            listing.sale_price_kes < listing.price_kes && (
              <span className='mt-1 text-[10px] font-medium text-ink-muted line-through font-mono'>
                {formatKes(listing.price_kes)}
              </span>
            )}
        </div>

        {/* Integrated Delete Button (replaces the massive trash can) */}
        <button
          onClick={() => removeListing(listing.id)}
          className='flex h-11 w-11 items-center justify-center text-ink-muted transition-all active:scale-95 hover:text-error'
          aria-label={`Remove ${productName} from cart`}
        >
          <div className='flex h-6 w-6 items-center justify-center rounded-full bg-surface-variant hover:bg-error/10 transition-colors duration-200'>
            <TbTrash className='h-3.5 w-3.5' aria-hidden='true' />
          </div>
        </button>
      </div>
    </div>
  )
}
