'use client'

import type { AddToBagProps } from '@app-types/ui/components'
import { ReferralCta } from '@components/listing/referralCta'
import { Button } from '@components/ui/button'
import { TbArrowRight } from 'react-icons/tb'
import { sanitizeUrl } from '@/lib/utils/url'

export function AddToBag({ listing, siteUrl }: AddToBagProps) {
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
    const safeUrl = sanitizeUrl(listing.source_url)
    if (!safeUrl) {
      return (
        <Button variant='secondary' size='lg' className='w-full' disabled>
          Unavailable
        </Button>
      )
    }

    return (
      <Button
        href={safeUrl}
        target='_blank'
        rel='noopener noreferrer'
        variant='primary'
        size='lg'
        className='w-full'
      >
        <span>View on Partner Site</span>
        <TbArrowRight className='h-5 w-5' />
      </Button>
    )
  }

  // 3. TEMPORARY OVERRIDE: Force all standard, preorder, and referral
  // checkouts straight to WhatsApp!
  return <ReferralCta listing={listing} siteUrl={siteUrl} />
}
