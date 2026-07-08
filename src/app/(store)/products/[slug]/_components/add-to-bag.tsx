"use client"

import { z } from "zod"
import { PublicVwStorefrontPdpRow } from "@app-types/supazod"
import { activeOfferAirlockSchema } from "@/lib/seo/structuredData"
import { ReferralCta } from "@/app/(store)/products/[slug]/_components/referral-cta"
import { Button } from "@components/ui/button"
import { TbArrowRight } from "react-icons/tb"
import { sanitizeUrl } from "@/lib/utils/url"

export type AddToBagProps = {
  product: PublicVwStorefrontPdpRow
  offer: z.infer<typeof activeOfferAirlockSchema>
  siteUrl: string
}

export function AddToBag({ product, offer, siteUrl }: AddToBagProps) {
  const status = (offer as any).status ?? "active"
  const quantity = offer.inventory_level ?? 0

  // 1. Stock Exception Guards (Keep this so they can't buy sold-out items)
  if (status === "sold" || status === "reserved" || quantity <= 0) {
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
  const offerType = (offer as any).offer_type ?? "standard"
  if (offerType === "affiliate") {
    const sourceUrl = (offer as any).source_url ?? ""
    const safeUrl = sanitizeUrl(sourceUrl)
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
  return <ReferralCta product={product} offer={offer} siteUrl={siteUrl} />
}
