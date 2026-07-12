"use client"

import { z } from "zod"
import { PublicVwStorefrontPdpRow } from "@schemas/supazod"
import { activeOfferAirlockSchema } from "@schemas/offers"
import { ReferralCta } from "@/app/(store)/products/[slug]/_components/referral-cta"
import { Button } from "@components/ui/button"

export type AddToOrderProps = {
  product: PublicVwStorefrontPdpRow
  offer: z.infer<typeof activeOfferAirlockSchema>
  siteUrl: string
}

export function AddToOrder({ product, offer, siteUrl }: AddToOrderProps) {
  const quantity = offer.inventory_level

  // 1. Stock Exception Guards (Keep this so they can't buy sold-out items)
  if (quantity <= 0) {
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

  // 3. TEMPORARY OVERRIDE: Force all standard, preorder, and referral
  // checkouts straight to WhatsApp!
  return <ReferralCta product={product} offer={offer} siteUrl={siteUrl} />
}
