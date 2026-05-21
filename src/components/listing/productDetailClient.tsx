'use client'

import { useState, useEffect } from 'react'
import type {
  Listing,
  ProductFamily,
  ProductWithBrand,
  ListingWithProduct,
  ConditionGrade,
} from '@app-types/product'
import { ImageGallery } from '@components/listing/imageGallery'
import VariantSelector from '@components/listing/variantSelector'
import { AddToCart } from '@components/listing/addToCart'
import { PriceDisplay } from '@components/ui/priceDisplay' // <-- V2.1 Upgrade!
import { findBetterDeal } from '@lib/products'
import {
  TbShieldCheck,
  TbBattery4,
  TbTruckDelivery,
  TbArrowBackUp,
} from 'react-icons/tb'

// V2.1 Dynamic Warranty Rule
function getWarrantyMonths(condition: ConditionGrade): number {
  switch (condition) {
    case 'new':
      return 12
    case 'premium':
    case 'excellent':
      return 6
    case 'good':
    case 'acceptable':
      return 3
    case 'for_parts':
      return 0
    default:
      return 3
  }
}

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

  const betterDeal = findBetterDeal(selectedListing, family.listings)
  const isPreorder = selectedListing.listing_type === 'preorder'

  // Safely fallback to price_kes to satisfy TypeScript's strict null checks
const currentPrice = selectedListing.effective_price_kes
const dealPrice = betterDeal ? betterDeal.effective_price_kes : 0
  const savingsFromDeal = betterDeal ? currentPrice - dealPrice : 0

  const displayImages =
    selectedListing.images && selectedListing.images.length > 0
      ? selectedListing.images
      : product.image
        ? [product.image]
        : []

  // TypeScript fix: Force the cast here so AddToCart is happy.
  // We know selectedListing (ListingRow) + product (ProductWithBrand) perfectly satisfies ListingWithProduct.
  const listingWithProduct = {
    ...selectedListing,
    product,
  } as unknown as ListingWithProduct

  const warrantyMonths = getWarrantyMonths(selectedListing.condition)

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

        {/* V2.1 Upgrade: The Smart Detail Variant handles Type A vs Type B automatically! */}
        <PriceDisplay
          variant='detail'
          pricing={selectedListing}
          isPreorder={isPreorder}
        />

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
                {warrantyMonths > 0
                  ? `${warrantyMonths}-Month Warranty`
                  : 'No Warranty (For Parts)'}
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
