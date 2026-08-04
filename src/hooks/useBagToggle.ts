"use client"

import { useCallback, useTransition } from "react"
import { useRouter } from "next/navigation"
import { addOrderItem, removeOrderItem } from "@lib/actions/orders"
import { useBagContentsStore } from "@/store/bagContentsStore"
import { useToastStore } from "@/store/toastStore"

type BagToggle = {
  /** True when this offer is in one of the shopper's live bags. */
  inBag: boolean
  /** Their line for it, needed to remove it. */
  orderItemId: string | undefined
  /** Adds when out, removes when in. */
  toggle: () => void
  isPending: boolean
}

/**
 * ONE OFFER'S BAG MEMBERSHIP, and the single way to flip it.
 *
 * Two surfaces flip the same bit: the buy box, and every card in the sibling
 * track. Written twice they would drift — one growing a toast the other lacks,
 * one forgetting that removal needs the ORDER ITEM id while adding needs the
 * OFFER id. So it lives once.
 *
 * Membership is read from `bagContentsStore`, the offer_id → order_item_id map
 * the store seeds server-side and revalidation refreshes. Nothing here keeps a
 * second copy of what is in the bag, which is what stops a surface inventing a
 * bag of its own.
 *
 * `productName` only ever reaches a toast, so a caller with nothing better may
 * pass the variant name or the bare product.
 */
export function useBagToggle(offerId: string, productName: string): BagToggle {
  const [isPending, startTransition] = useTransition()
  const router = useRouter()
  const addToast = useToastStore(s => s.addToast)
  const orderItemId = useBagContentsStore(s => s.offerToItem[offerId])

  const toggle = useCallback(() => {
    startTransition(async () => {
      // Removal is addressed by the LINE, addition by the OFFER. Getting these
      // the wrong way round is the failure this indirection exists to prevent.
      const res =
        orderItemId === undefined
          ? await addOrderItem(offerId)
          : await removeOrderItem(orderItemId)

      if (res.success) {
        // The action deliberately does not revalidate, so refreshing this tree
        // is the caller's job: the header count, the drawer and the offer→item
        // map all live in the store layout above us. Measured jump-free.
        router.refresh()
        addToast({
          title:
            orderItemId === undefined ? "Added to bag" : "Removed from bag",
          description:
            orderItemId === undefined
              ? `${productName} has been added to your bag.`
              : `${productName} was removed from your bag.`,
          type: "success",
        })
        return
      }

      addToast({
        title: orderItemId === undefined ? "Failed to add" : "Couldn't remove",
        description: res.error || "An unexpected error occurred.",
        type: "error",
      })
    })
  }, [offerId, orderItemId, productName, addToast, router])

  return {
    inBag: orderItemId !== undefined,
    orderItemId,
    toggle,
    isPending,
  }
}
