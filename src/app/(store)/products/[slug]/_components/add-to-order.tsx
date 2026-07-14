"use client"

import { z } from "zod"
import { activeOfferAirlockSchema } from "@schemas/offers"
import { ReferralCta } from "@/app/(store)/products/[slug]/_components/referral-cta"
import { Button } from "@components/ui/button"
import type { getStorefrontPDP } from "@data/offers"

export type AddToOrderProps = {
  product: NonNullable<Awaited<ReturnType<typeof getStorefrontPDP>>>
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

  // 3. TEMPORARY OVERRIDE: Force all checkouts straight to WhatsApp!
  return <ReferralCta product={product} offer={offer} siteUrl={siteUrl} />
}
