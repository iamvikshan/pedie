'use client'

import { useState, useEffect } from 'react'
import type {
  Listing,
  ProductFamily,
  ProductWithBrand,
  ListingWithProduct,
} from '@app-types/product'
import { ImageGallery } from '@components/listing/imageGallery'
import VariantSelector from '@components/listing/variantSelector'
import { AddToCart } from '@components/listing/addToCart'
import { calculateDeposit, formatKes } from '@/lib/pricing'
import { findBetterDeal } from '@lib/products'
import {
  TbShieldCheck,
  TbBattery4,
  TbTruckDelivery,
  TbArrowBackUp,
} from 'react-icons/tb'

interface ProductDetailClientProps {
  family: ProductFamily
  product: ProductWithBrand
  initialListing?: Listing
}

export default function ProductDetailClient({
  family,
  product,
  initialListing,
}: ProductDetailClientProps) {
  const [selectedListing, setSelectedListing] = useState<Listing>(
    initialListing ?? family.representative
  )

  useEffect(() => {
    try {
      window.history.replaceState(null, '', `/listings/${selectedListing.sku}`)
    } catch (error) {
      console.error('Failed to update URL:', error)
    }
  }, [selectedListing.sku])

  // V2.1: Database now supplies exact pricing columns
  const effectivePrice = selectedListing.effective_price_kes
  const originalPrice = selectedListing.price_kes
  const savingsAmount = originalPrice - effectivePrice

  const betterDeal = findBetterDeal(selectedListing, family.listings)
  const isPreorder = selectedListing.listing_type === 'preorder'
  const savingsFromDeal = betterDeal
    ? effectivePrice - betterDeal.effective_price_kes
    : 0

  // V2.1: product.image is now a singular string. Wrap in array for the gallery if needed.
  const displayImages =
    selectedListing.images && selectedListing.images.length > 0
      ? selectedListing.images
      : product.image
        ? [product.image]
        : []

  const listingWithProduct: ListingWithProduct = {
    ...selectedListing,
    product,
  }

  return (
    <div className='mb-16 grid grid-cols-1 gap-8 md:grid-cols-2 lg:gap-12'>
      {/* LEFT COLUMN: Sticky Image Gallery */}
      <div className='h-fit md:sticky md:top-24'>
        <ImageGallery
          images={displayImages}
          productName={`${product.brand.name} ${product.name} - ${selectedListing.color}`}
        />
      </div>

      {/* RIGHT COLUMN: Info & Actions */}
      <div className='flex flex-col gap-8'>
        {/* Title Block */}
        <div className='flex flex-col items-start gap-4'>
          <h1 className='text-3xl font-extrabold tracking-tight text-ink md:text-4xl lg:text-5xl'>
            {product.brand.name} {product.name}
          </h1>
        </div>

        {/* The BackMarket Price Anchor */}
        <div className='flex flex-col gap-1'>
          <div className='flex items-end gap-3'>
            <span className='text-4xl font-black tracking-tighter text-ink'>
              {formatKes(effectivePrice)}
            </span>
            {selectedListing.is_sale && (
              <span className='mb-1 text-lg font-bold text-ink-muted line-through'>
                {formatKes(originalPrice)}
              </span>
            )}
          </div>
          {selectedListing.is_sale && (
            <span className='inline-flex w-fit items-center rounded-full bg-success/10 px-3 py-1 text-xs font-bold text-success'>
              Save {formatKes(savingsAmount)}
            </span>
          )}
          {isPreorder && (
            <span className='mt-2 text-sm font-semibold text-primary'>
              Pre-order Deposit: {formatKes(calculateDeposit(effectivePrice))}
            </span>
          )}
        </div>

        {/* Interactive Variant Selection */}
        <VariantSelector
          listings={family.listings}
          selectedListing={selectedListing}
          onSelect={setSelectedListing}
          betterDeal={betterDeal}
          savings={savingsFromDeal}
        />

        {/* Checkout Actions Block */}
        <div className='flex flex-col gap-6 border-t border-border/50 pt-6'>
          <AddToCart listing={listingWithProduct} />

          {/* THE TRUST STACK */}
          <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-2xl bg-surface-variant/30 p-5 border border-border/50'>
            <div className='flex items-center gap-3'>
              <TbShieldCheck className='h-6 w-6 text-primary shrink-0' />
              <span className='text-sm font-bold text-ink'>
                12-Month Warranty
              </span>
            </div>
            <div className='flex items-center gap-3'>
              <TbBattery4 className='h-6 w-6 text-primary shrink-0' />
              <span className='text-sm font-bold text-ink'>
                Min. 80% Battery Health
              </span>
            </div>
            <div className='flex items-center gap-3'>
              <TbTruckDelivery className='h-6 w-6 text-primary shrink-0' />
              <span className='text-sm font-bold text-ink'>
                Free Express Delivery
              </span>
            </div>
            <div className='flex items-center gap-3'>
              <TbArrowBackUp className='h-6 w-6 text-primary shrink-0' />
              <span className='text-sm font-bold text-ink'>
                7-Day Free Returns
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
