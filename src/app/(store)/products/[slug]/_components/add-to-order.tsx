"use client"

import { z } from "zod"
import { activeOfferAirlockSchema } from "@schemas/offers"
import { Button } from "@components/ui/button"
import type { getStorefrontPDP } from "@data/offers"
import { useCallback, useTransition } from "react"
import { addOrderItem } from "@lib/actions/orders"
import { useActiveOrderStore } from "@/store/activeOrderStore"
import { useToastStore } from "@/store/toastStore"
import {
  TbLoader2,
  TbShoppingBag,
  TbExternalLink,
  TbBrandWhatsapp,
} from "react-icons/tb"

export type AddToOrderProps = {
  product: NonNullable<Awaited<ReturnType<typeof getStorefrontPDP>>>
  offer: z.infer<typeof activeOfferAirlockSchema>
  siteUrl?: string
}

/**
 * Renders the offer's call-to-action. The DB resolves every offer to exactly
 * one CTA descriptor (offer.cta); this component renders it verbatim:
 *  - add_to_bag: a button that adds the offer to its (standard/preorder) bag
 *  - external:   an anchor to the affiliate source
 *  - whatsapp:   an anchor to the DB-assembled wa.me deep link
 */
export function AddToOrder({ product, offer }: AddToOrderProps) {
  const { cta } = offer
  const [isPending, startTransition] = useTransition()
  const openActiveOrderDrawer = useActiveOrderStore(
    s => s.openActiveOrderDrawer,
  )
  const addToast = useToastStore(s => s.addToast)

  const handleAddToBag = useCallback(() => {
    startTransition(async () => {
      const res = await addOrderItem(offer.offer_id)
      if (res.success) {
        addToast({
          title: "Added to bag",
          description: `${product.product_name} has been added to your bag.`,
          type: "success",
        })
        openActiveOrderDrawer()
      } else {
        addToast({
          title: "Failed to add",
          description: res.error || "An unexpected error occurred.",
          type: "error",
        })
      }
    })
  }, [addToast, openActiveOrderDrawer, offer.offer_id, product.product_name])

  // Off-platform routes (affiliate / WhatsApp) render as external links.
  if (cta.kind !== "add_to_bag") {
    if (!cta.url) return null
    const Icon = cta.kind === "whatsapp" ? TbBrandWhatsapp : TbExternalLink
    return (
      <Button
        href={cta.url}
        target='_blank'
        rel='noopener noreferrer nofollow'
        variant='checkout'
        size='lg'
        className='w-full text-lg h-14'
        leadingIcon={<Icon className='h-5 w-5' />}
      >
        {cta.label}
      </Button>
    )
  }

  // Baggable (standard / preorder). Standard offers only reach here in stock.
  if (offer.inventory_level <= 0 && cta.bag_type === "standard") {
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

  return (
    <Button
      variant='checkout'
      size='lg'
      className='w-full text-lg h-14 flex items-center justify-center gap-2'
      onClick={handleAddToBag}
      disabled={isPending}
    >
      {isPending ? (
        <TbLoader2 className='h-5 w-5 animate-spin' />
      ) : (
        <TbShoppingBag className='h-5 w-5' />
      )}
      <span>{cta.label}</span>
    </Button>
  )
}
