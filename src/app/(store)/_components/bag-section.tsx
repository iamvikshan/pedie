"use client"

import { ProductStack } from "./product-stack"
import type { OfferSibling } from "@schemas/offers"
import { BagSummary } from "./bag-summary"
import { Button } from "@/components/ui/button"
import { buttonVariants } from "@components/ui/button-variants"
import Link from "next/link"
import { cn } from "@utils/cn"
import { IconLoader2, IconChevronDown } from "@tabler/icons-react"
import { removeOrderItem } from "@lib/actions/orders"
import { useRouter } from "next/navigation"
import { useOptimistic, useTransition, useCallback, useState } from "react"
import type { ActiveBag } from "@data/orders"
import type { BagItemRow } from "./bag-drawer"
import { Badge } from "@components/ui/badge"

const BAG_LABEL: Record<string, string> = {
  standard: "In-Stock",
  preorder: "Preorder",
}

export type BagSectionProps = {
  bag: ActiveBag
  onClose: () => void
  defaultExpanded?: boolean
}

/**
 * One shared empty group. A fresh `[]` per render is a new prop identity, so
 * every stack whose product has no siblings would re-render on any bag change.
 */
const NO_UNITS: OfferSibling[] = []

function groupByProduct(items: BagItemRow[]): BagItemRow[][] {
  const order: string[] = []
  const groups = new Map<string, BagItemRow[]>()
  for (const item of items) {
    const key = item.product_id ?? item.order_item_id ?? item.offer_id ?? ""
    const existing = groups.get(key)
    if (existing) {
      existing.push(item)
    } else {
      groups.set(key, [item])
      order.push(key)
    }
  }
  return order.map(key => groups.get(key) ?? [])
}

export function BagSection({
  bag,
  onClose,
  defaultExpanded = true,
}: BagSectionProps) {
  const [isPending, startTransition] = useTransition()
  const router = useRouter()
  const [expanded, setExpanded] = useState(defaultExpanded)
  const toggleExpanded = useCallback(() => {
    setExpanded(prev => !prev)
  }, [])
  const bagType = bag.order.bag_type

  const [optimisticItems, setOptimisticItems] = useOptimistic(
    bag.items,
    (state, removedId: string) =>
      state.filter(item => item.order_item_id !== removedId),
  )

  const handleRemove = useCallback(
    (orderItemId: string) => {
      startTransition(async () => {
        setOptimisticItems(orderItemId)
        const res = await removeOrderItem(orderItemId)
        if (!res.success) {
          console.error("Failed to remove item:", res)
          return
        }
        // The optimistic update only hides the row. The header count and the
        // totals are server-rendered a level up, and the action leaves the
        // refresh to its caller, so without this they keep quoting a stale bag.
        router.refresh()
      })
    },
    [setOptimisticItems, router],
  )

  // Only a bag still open for shopping takes additions. `get_or_create_bag`
  // returns the caller's `payment_due` order of that bag type ahead of any
  // other, so an Add against a frozen bag resolves to the frozen bag itself
  // and `add_to_bag` raises `Order is not a bag`. Offering a control that can
  // only fail is the thing to avoid.
  const acceptsAdditions = bag.order.status === "bag"

  if (optimisticItems.length === 0) return null

  const count = optimisticItems.length
  const groups = groupByProduct(optimisticItems)

  return (
    <section className='flex flex-col gap-4 border-b border-border/40 pb-6 last:border-0'>
      <Button
        variant='ghost'
        onClick={toggleExpanded}
        aria-expanded={expanded}
        className='flex items-center justify-between text-left p-0 h-auto hover:bg-transparent'
      >
        <span className='flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground'>
          {BAG_LABEL[bagType] ?? bagType} Bag
          <Badge variant='secondary' size='sm' className='rounded-full'>
            {count}
          </Badge>
        </span>
        <IconChevronDown
          className={`size-4 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`}
          aria-hidden='true'
        />
      </Button>

      {expanded && (
        <>
          <div className='flex flex-col gap-4'>
            {groups.map(group => (
              <ProductStack
                key={group[0]?.product_id ?? group[0]?.order_item_id}
                items={group}
                units={bag.siblings[group[0]?.product_id ?? ""] ?? NO_UNITS}
                acceptsAdditions={acceptsAdditions}
                onRemove={handleRemove}
              />
            ))}
          </div>

          <BagSummary totals={bag.totals} isPending={isPending} />

          <div className='w-full'>
            <Link
              href={`/checkout?orderId=${bag.order.id}`}
              onClick={onClose}
              className={cn(
                buttonVariants({ size: "lg" }),
                "w-full h-12 flex items-center justify-center gap-2",
              )}
            >
              {isPending && <IconLoader2 className='size-5 animate-spin' />}
              Checkout {BAG_LABEL[bagType] ?? bagType}
            </Link>
          </div>
        </>
      )}
    </section>
  )
}
