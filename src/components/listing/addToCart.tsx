'use client'

import type { ListingWithProduct } from '@app-types/product'
import { ReferralCta } from '@components/listing/referralCta'
import { Button } from '@components/ui/button'
import { TbArrowRight } from 'react-icons/tb'

interface AddToCartProps {
  listing: ListingWithProduct
}

export function AddToCart({ listing }: AddToCartProps) {
  // We can leave the store hooks here so it doesn't break your imports,
  // even though we are bypassing them for now.

  // 1. Stock Exception Guards (Keep this so they can't buy sold-out items)
  if (listing.status === 'sold' || listing.status === 'reserved') {
    return (
      <Button
        variant='secondary'
        size='lg'
        className='w-full opacity-60'
        disabled
      >
        Sold Out
      </Button>
    )
  }

  // 2. Out-of-Platform Partner Channel (Affiliate)
  if (listing.listing_type === 'affiliate') {
    if (!listing.source_url) {
      return (
        <Button variant='secondary' size='lg' className='w-full' disabled>
          Unavailable
        </Button>
      )
    }

    return (
      <a
        href={listing.source_url}
        target='_blank'
        rel='noopener noreferrer'
        className='inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-8 h-12 text-base font-bold text-white transition-all duration-200 hover:bg-primary/90 active:scale-[0.98] shadow-md shadow-primary/10'
      >
        <span>View on Partner Site</span>
        <TbArrowRight className='h-5 w-5' />
      </a>
    )
  }

  // 3. TEMPORARY OVERRIDE: Force all standard, preorder, and referral
  // checkouts straight to WhatsApp!
  return <ReferralCta listing={listing} />
}

// 'use client'

// import type { ListingWithProduct } from '@app-types/product'
// import { ReferralCta } from '@components/listing/referralCta'
// import { Button } from '@components/ui/button'
// import { useCartStore } from '@lib/cart/store'
// import { TbCheck, TbArrowRight } from 'react-icons/tb'

// interface AddToCartProps {
//   listing: ListingWithProduct
// }

// export function AddToCart({ listing }: AddToCartProps) {
//   const addListing = useCartStore(s => s.addListing)
//   const inCart = useCartStore(s => s.hasListing(listing.id))

//   const handleClick = () => {
//     addListing(listing)
//   }

//   // 1. WhatsApp / Referral Fallback Channel
//   if (listing.listing_type === 'referral' ) {
//     return <ReferralCta listing={listing} />
//   }

//   // 2. Out-of-Platform Partner Channel (Affiliate)
//   if (listing.listing_type === 'affiliate') {
//     if (!listing.source_url) {
//       return (
//         <Button variant='secondary' size='lg' className='w-full' disabled>
//           Unavailable
//         </Button>
//       )
//     }

//     return (
//       <a
//         href={listing.source_url}
//         target='_blank'
//         rel='noopener noreferrer'
//         className='inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-8 h-12 text-base font-bold text-white transition-all duration-200 hover:bg-primary/90 active:scale-[0.98] shadow-md shadow-primary/10'
//       >
//         <span>View on Partner Site</span>
//         <TbArrowRight className='h-5 w-5' />
//       </a>
//     )
//   }

//   // 3. Stock Exception Guards
//   if (listing.status === 'sold' || listing.status === 'reserved') {
//     return (
//       <Button
//         variant='secondary'
//         size='lg'
//         className='w-full opacity-60'
//         disabled
//       >
//         Sold Out
//       </Button>
//     )
//   }

//   // 4. In-Cart State Reassurance (Premium Glass Interaction)
//   if (inCart) {
//     return (
//       <div className='flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-success/30 bg-success/5 font-bold text-success shadow-sm'>
//         <TbCheck className='h-5 w-5' />
//         <span>Item in Cart</span>
//       </div>
//     )
//   }

//   // 5. Canonical Purchase Channel (Standard or Deposit-Based Preorder)
//   return (
//     <Button
//       variant='primary'
//       size='lg'
//       className='w-full h-12 text-base font-bold shadow-md shadow-primary/10 active:scale-[0.99]'
//       onClick={handleClick}
//     >
//       {listing.listing_type === 'preorder' ? 'Preorder Now' : 'Add to Cart'}
//     </Button>
//   )
// }
