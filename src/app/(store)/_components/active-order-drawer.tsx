"use client"

import { useActiveOrderStore, useHasHydrated } from "@/store/activeOrderStore"
import { useMediaQuery } from "@/hooks/useMediaQuery"
import { ActiveOrderItem } from "./active-order-item"
import { ActiveOrderSummary } from "./active-order-summary"
import { Button } from "@components/ui/button"
import { TbShoppingBag, TbGhost2, TbLoader2 } from "react-icons/tb"
import { GlassDrawer } from "@components/ui/glass-drawer"
import { updateOrderItemQuantity, removeOrderItem } from "@lib/actions/orders"
import { useOptimistic, useTransition, useCallback } from "react"
import type { z } from "zod"
import type {
  publicVwStorefrontActiveOrderItemsRowSchema,
  publicVwActiveOrderTotalsRowSchema,
} from "@schemas/supazod"

export type ActiveOrderItemRow = z.infer<
  typeof publicVwStorefrontActiveOrderItemsRowSchema
>
export type ActiveOrderTotals = z.infer<
  typeof publicVwActiveOrderTotalsRowSchema
>

export type ActiveOrderDrawerProps = {
  initialItems: ActiveOrderItemRow[]
  initialTotals: ActiveOrderTotals
}

export function ActiveOrderDrawer({
  initialItems,
  initialTotals,
}: ActiveOrderDrawerProps) {
  const { isOpen, closeActiveOrderDrawer } = useActiveOrderStore()
  const hydrated = useHasHydrated()
  const [isPending, startTransition] = useTransition()
  const isMobile = useMediaQuery("(max-width: 768px)")
  const side = isMobile ? "bottom" : "right"

  const [optimisticItems, setOptimisticItems] = useOptimistic(
    initialItems,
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

  if (!hydrated) return null

  const handleUpdateQuantity = useCallback(
    (orderItemId: string, quantity: number) => {
      startTransition(async () => {
        setOptimisticItems({ type: "update", id: orderItemId, quantity })
        const res = await updateOrderItemQuantity(orderItemId, quantity)
        if (!res.success) {
          console.error("Failed to update item quantity:", res)
        }
      })
    },
    [setOptimisticItems],
  )

  const handleRemove = useCallback(
    (orderItemId: string) => {
      startTransition(async () => {
        setOptimisticItems({ type: "delete", id: orderItemId })
        const res = await removeOrderItem(orderItemId)
        if (!res.success) {
          console.error("Failed to remove item:", res)
        }
      })
    },
    [setOptimisticItems],
  )

  const itemCount = optimisticItems.reduce(
    (sum, item) => sum + (item.quantity ?? 1),
    0,
  )

  return (
    <GlassDrawer
      isOpen={isOpen}
      onClose={closeActiveOrderDrawer}
      side={side}
      dragToDismiss={isMobile}
      header={
        <h2 className='flex items-center gap-2 text-xl font-extrabold text-ink tracking-tight'>
          <TbShoppingBag className='h-6 w-6 text-primary' />
          Your Order
          {itemCount > 0 && (
            <span className='flex h-6 min-w-[24px] items-center justify-center rounded-full bg-surface-variant text-xs font-bold text-ink-muted ml-1'>
              {itemCount}
            </span>
          )}
        </h2>
      }
      footer={
        optimisticItems.length > 0 ? (
          <div className='flex flex-col gap-3'>
            <ActiveOrderSummary totals={initialTotals} isPending={isPending} />
            <Button
              href='/checkout'
              onClick={closeActiveOrderDrawer}
              className='mt-3 w-full text-lg h-14 flex items-center justify-center gap-2'
              disabled={isPending}
            >
              {isPending && <TbLoader2 className='h-5 w-5 animate-spin' />}
              Proceed to Checkout
            </Button>
            <Button
              variant='ghost'
              onClick={closeActiveOrderDrawer}
              className='w-full text-sm text-ink-muted hover:text-ink'
            >
              Continue Shopping
            </Button>
          </div>
        ) : undefined
      }
    >
      {/* Drawer Body - Items Array or Empty State */}
      {optimisticItems.length === 0 ? (
        <div className='flex h-full flex-col items-center justify-center text-center'>
          <div className='mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-surface-variant text-ink-muted/50'>
            <TbGhost2 className='h-10 w-10' />
          </div>
          <h3 className='mb-2 text-xl font-bold text-ink'>
            Your order is empty
          </h3>
          <p className='mb-8 text-sm text-ink-muted max-w-[250px]'>
            Looks like you haven&apos;t added any stuff to your order yet.
          </p>
          <Button
            href='/shop'
            onClick={closeActiveOrderDrawer}
            variant='secondary'
            className='w-full'
          >
            Start Shopping
          </Button>
        </div>
      ) : (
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
      )}
    </GlassDrawer>
  )
}
