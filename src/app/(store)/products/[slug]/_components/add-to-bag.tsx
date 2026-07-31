"use client"

import { useBagContentsStore } from "@/store/bagContentsStore"
import { useToastStore } from "@/store/toastStore"
import { Button } from "@/components/ui/button"
import { buttonVariants } from "@components/ui/button-variants"
import type { getStorefrontPDP } from "@data/offers"
import { addOrderItem, removeOrderItem } from "@lib/actions/orders"
import { activeOfferSchema } from "@schemas/offers"
import { useCallback, useTransition } from "react"
import Link from "next/link"
import { cn } from "@utils/cn"
import {
  IconBrandWhatsapp,
  IconExternalLink,
  IconShoppingBag,
  IconTrash,
} from "@tabler/icons-react"
import type { z } from "@schemas/supazod"

export type AddToBagProps = {
  product: NonNullable<Awaited<ReturnType<typeof getStorefrontPDP>>>
  offer: z.infer<typeof activeOfferSchema>
  siteUrl?: string
}

/**
 * Renders the offer's call-to-action. The DB resolves every offer to exactly
 * one CTA descriptor (offer.cta); this component renders it verbatim:
 *  - add_to_bag: a button that adds the offer to its (standard/preorder) bag
 *  - external:   an anchor to the affiliate source
 *  - whatsapp:   an anchor to the DB-assembled wa.me deep link
 */
export function AddToBag({ product, offer }: AddToBagProps) {
  const { cta } = offer
  const [isPending, startTransition] = useTransition()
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
      } else {
        addToast({
          title: "Failed to add",
          description: res.error || "An unexpected error occurred.",
          type: "error",
        })
      }
    })
  }, [addToast, offer.offer_id, product.product_name])

  const inBagItemId = useBagContentsStore(s => s.offerToItem[offer.offer_id])

  const handleRemove = useCallback(() => {
    if (!inBagItemId) return
    startTransition(async () => {
      const res = await removeOrderItem(inBagItemId)
      if (res.success) {
        addToast({
          title: "Removed from bag",
          description: `${product.product_name} was removed from your bag.`,
          type: "success",
        })
      } else {
        addToast({
          title: "Couldn't remove",
          description: res.error || "An unexpected error occurred.",
          type: "error",
        })
      }
    })
  }, [inBagItemId, addToast, product.product_name])

  // Off-platform routes (affiliate / WhatsApp) render as external links.
  if (cta.kind !== "add_to_bag") {
    if (!cta.url) return null
    const Icon = cta.kind === "whatsapp" ? IconBrandWhatsapp : IconExternalLink
    return (
      <Link
        href={cta.url}
        target='_blank'
        rel='noopener noreferrer nofollow'
        className={cn(
          buttonVariants({ variant: "default", size: "lg" }),
          "w-full rounded-full text-lg h-14 font-bold shadow-md flex items-center justify-center gap-2",
        )}
      >
        <Icon className='size-5' />
        <span>{cta.label}</span>
      </Link>
    )
  }

  // Already in a bag → offer removal (undo).
  if (inBagItemId) {
    return (
      <Button
        type='button'
        variant='secondary'
        size='lg'
        loading={isPending}
        disabled={isPending}
        onClick={handleRemove}
        className='w-full rounded-full text-lg h-14 font-bold flex items-center justify-center gap-2'
      >
        <IconTrash className='size-5' />
        <span>Remove from bag</span>
      </Button>
    )
  }

  // Baggable (standard / preorder). Standard offers only reach here in stock.
  if (offer.inventory_level <= 0 && cta.bag_type === "standard") {
    return (
      <Button
        type='button'
        variant='secondary'
        size='lg'
        className='w-full rounded-full opacity-60 text-lg h-14 font-bold'
        disabled
      >
        Sold Out
      </Button>
    )
  }

  return (
    <Button
      type='button'
      variant='default'
      size='lg'
      loading={isPending}
      disabled={isPending}
      onClick={handleAddToBag}
      className='w-full rounded-full text-lg h-14 font-bold shadow-md flex items-center justify-center gap-2'
    >
      <IconShoppingBag className='size-5' />
      <span>{cta.label}</span>
    </Button>
  )
}
