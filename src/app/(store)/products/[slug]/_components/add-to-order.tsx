"use client"

import { z } from "zod"
import { activeOfferAirlockSchema } from "@schemas/offers"
import { Button } from "@components/ui/button"
import type { getStorefrontPDP } from "@data/offers"
import { useCallback, useTransition } from "react"
import { addOrderItem } from "@lib/actions/orders"
import { useActiveOrderStore } from "@/store/activeOrderStore"
import { useToastStore } from "@/store/toastStore"
import { TbLoader2, TbShoppingBag } from "react-icons/tb"

export type AddToOrderProps = {
  product: NonNullable<Awaited<ReturnType<typeof getStorefrontPDP>>>
  offer: z.infer<typeof activeOfferAirlockSchema>
  siteUrl?: string
}

export function AddToOrder({ product, offer }: AddToOrderProps) {
  const quantity = offer.inventory_level
  const [isPending, startTransition] = useTransition()
  const openActiveOrderDrawer = useActiveOrderStore(
    s => s.openActiveOrderDrawer,
  )
  const addToast = useToastStore(s => s.addToast)

  const handleAddToOrder = useCallback(() => {
    startTransition(async () => {
      const res = await addOrderItem(offer.offer_id)
      if (res.success) {
        addToast({
          title: "Added to order",
          description: `${product.product_name} has been added to your order.`,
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

  return (
    <Button
      variant='checkout'
      size='lg'
      className='w-full text-lg h-14 flex items-center justify-center gap-2'
      onClick={handleAddToOrder}
      disabled={isPending}
    >
      {isPending ? (
        <TbLoader2 className='h-5 w-5 animate-spin' />
      ) : (
        <TbShoppingBag className='h-5 w-5' />
      )}
      <span>Add to Order</span>
    </Button>
  )
}
