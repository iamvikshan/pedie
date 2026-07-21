"use client"

import { ActiveOrderItem } from "./active-order-item"
import { ActiveOrderSummary } from "./active-order-summary"
import { Button } from "@components/ui/button"
import { TbLoader2 } from "react-icons/tb"
import { updateOrderItemQuantity, removeOrderItem } from "@lib/actions/orders"
import { useOptimistic, useTransition, useCallback } from "react"
import type { ActiveBag } from "@data/orders"

const BAG_LABEL: Record<string, string> = {
  standard: "In-Stock",
  preorder: "Preorder",
}

export type BagSectionProps = {
  bag: ActiveBag
  onClose: () => void
}

/**
 * One bag in the drawer. Standard and preorder bags never mix, so each is a
 * self-contained section with its own optimistic item state, totals, and
 * checkout button (bags are checked out independently).
 */
export function BagSection({ bag, onClose }: BagSectionProps) {
  const [isPending, startTransition] = useTransition()
  const bagType = bag.order.bag_type

  const [optimisticItems, setOptimisticItems] = useOptimistic(
    bag.items,
    (
      state,
      action: { type: "update" | "delete"; id: string; quantity?: number },
    ) => {
      if (action.type === "delete") {
        return state.filter(item => item.order_item_id !== action.id)
      }
      return state.map(item =>
        item.order_item_id === action.id
          ? { ...item, quantity: action.quantity ?? 1 }
          : item,
      )
    },
  )

  const handleUpdateQuantity = useCallback(
    (orderItemId: string, quantity: number) => {
      startTransition(async () => {
        setOptimisticItems({ type: "update", id: orderItemId, quantity })
        const res = await updateOrderItemQuantity(orderItemId, quantity)
        if (!res.success) console.error("Failed to update item quantity:", res)
      })
    },
    [setOptimisticItems],
  )

  const handleRemove = useCallback(
    (orderItemId: string) => {
      startTransition(async () => {
        setOptimisticItems({ type: "delete", id: orderItemId })
        const res = await removeOrderItem(orderItemId)
        if (!res.success) console.error("Failed to remove item:", res)
      })
    },
    [setOptimisticItems],
  )

  if (optimisticItems.length === 0) return null

  return (
    <section className='flex flex-col gap-4 border-b border-border/40 pb-6 last:border-0'>
      <div className='flex items-center justify-between'>
        <span className='text-xs font-bold uppercase tracking-wider text-ink-muted'>
          {BAG_LABEL[bagType] ?? bagType} Bag
        </span>
        <span className='rounded-full bg-surface-variant px-2 py-0.5 text-xs font-bold text-ink-muted'>
          {optimisticItems.reduce((s, i) => s + (i.quantity ?? 1), 0)}
        </span>
      </div>

      <div className='flex flex-col gap-4'>
        {optimisticItems.map(item => (
          <ActiveOrderItem
            key={item.order_item_id ?? item.offer_id}
            item={item}
            onUpdateQuantity={handleUpdateQuantity}
            onRemove={handleRemove}
          />
        ))}
      </div>

      <ActiveOrderSummary totals={bag.totals} isPending={isPending} />

      <Button
        href={`/checkout?orderId=${bag.order.id}`}
        onClick={onClose}
        className='w-full h-12 flex items-center justify-center gap-2'
        disabled={isPending}
      >
        {isPending && <TbLoader2 className='h-5 w-5 animate-spin' />}
        Checkout {BAG_LABEL[bagType] ?? bagType}
      </Button>
    </section>
  )
}
