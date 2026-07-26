"use client"

import { z } from "zod"
import { activeOfferAirlockSchema } from "@schemas/offers"
import { Button } from "@components/ui/banned-button"
import type { getStorefrontPDP } from "@data/offers"
import { useCallback, useTransition } from "react"
import { addOrderItem, removeOrderItem } from "@lib/actions/orders"
import { useToastStore } from "@/store/toastStore"
import { useBagContentsStore } from "@/store/bagContentsStore"
import {
  TbLoader2,
  TbShoppingBag,
  TbExternalLink,
  TbBrandWhatsapp,
  TbTrash,
} from "react-icons/tb"

export type AddToBagProps = {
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
export function AddToBag({ product, offer }: AddToBagProps) {
  const { cta } = offer
  const [isPending, startTransition] = useTransition()
  const addToast = useToastStore(s => s.addToast)

  // NOTE: We intentionally do NOT open the bag drawer on add. Toast + the
  // header bag counter (which updates via revalidatePath on the server action)
  // are the only signals — the drawer opens only when the user clicks the
  // bag icon. This kills two symptoms at once: the "bag draws empty then
  // items appear" race (drawer no longer opens ahead of the revalidation)
  // and the "flow-breaking auto-slide" that interrupted continued shopping.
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

  // If this exact offer is already in a bag, the CTA becomes "Remove" — a
  // second add is a no-op (units are one-of-one), so the button must offer the
  // inverse action instead of looking dead. The in-bag map is server-seeded.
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

  // Already in a bag → offer removal (undo). Shown even if stock has since
  // dropped, so the shopper can always take it back out.
  if (inBagItemId) {
    return (
      <Button
        variant='secondary'
        size='lg'
        className='w-full text-lg h-14 flex items-center justify-center gap-2'
        onClick={handleRemove}
        disabled={isPending}
      >
        {isPending ? (
          <TbLoader2 className='h-5 w-5 animate-spin' />
        ) : (
          <TbTrash className='h-5 w-5' />
        )}
        <span>Remove from bag</span>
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
