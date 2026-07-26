"use client"

import { ProductStack } from "./product-stack"
import { BagSummary } from "./bag-summary"
import { Button } from "@components/ui/banned-button"
import { TbLoader2, TbChevronDown } from "react-icons/tb"
import { removeOrderItem } from "@lib/actions/orders"
import { useOptimistic, useTransition, useCallback, useState } from "react"
import type { ActiveBag } from "@data/orders"
import type { BagItemRow } from "./bag-drawer"

const BAG_LABEL: Record<string, string> = {
  standard: "In-Stock",
  preorder: "Preorder",
}

export type BagSectionProps = {
  bag: ActiveBag
  onClose: () => void
  defaultExpanded?: boolean
}

// Group a bag's lines by product, preserving first-seen order. Units of the
// same product form one 3D stack; distinct products render as separate stacks.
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

/**
 * One bag in the drawer. Standard and preorder bags never mix, so each is a
 * self-contained section with its own optimistic item state, totals, and
 * checkout button (bags are checked out independently). Lines are grouped by
 * product into stacks. Collapsible so the stale bag can sit collapsed above
 * the active one.
 */
export function BagSection({
  bag,
  onClose,
  defaultExpanded = true,
}: BagSectionProps) {
  const [isPending, startTransition] = useTransition()
  const [expanded, setExpanded] = useState(defaultExpanded)
  const toggleExpanded = useCallback(() => {
    setExpanded(prev => !prev)
  }, [])
  const bagType = bag.order.bag_type

  // Optimistic removal only — quantity is not editable (unique units); adding a
  // sibling goes through the server action + revalidation, not optimistic state.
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
        if (!res.success) console.error("Failed to remove item:", res)
      })
    },
    [setOptimisticItems],
  )

  if (optimisticItems.length === 0) return null

  const count = optimisticItems.length
  const groups = groupByProduct(optimisticItems)

  return (
    <section className='flex flex-col gap-4 border-b border-border/40 pb-6 last:border-0'>
      <button
        type='button'
        onClick={toggleExpanded}
        aria-expanded={expanded}
        className='flex items-center justify-between text-left'
      >
        <span className='flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink-muted'>
          {BAG_LABEL[bagType] ?? bagType} Bag
          <span className='rounded-full bg-surface-variant px-2 py-0.5 text-xs font-bold text-ink-muted'>
            {count}
          </span>
        </span>
        <TbChevronDown
          className={`h-4 w-4 text-ink-muted transition-transform ${expanded ? "rotate-180" : ""}`}
          aria-hidden='true'
        />
      </button>

      {expanded && (
        <>
          <div className='flex flex-col gap-4'>
            {groups.map(group => (
              <ProductStack
                key={group[0]?.product_id ?? group[0]?.order_item_id}
                items={group}
                onRemove={handleRemove}
              />
            ))}
          </div>

          <BagSummary totals={bag.totals} isPending={isPending} />

          <Button
            href={`/checkout?orderId=${bag.order.id}`}
            onClick={onClose}
            className='w-full h-12 flex items-center justify-center gap-2'
            disabled={isPending}
          >
            {isPending && <TbLoader2 className='h-5 w-5 animate-spin' />}
            Checkout {BAG_LABEL[bagType] ?? bagType}
          </Button>
        </>
      )}
    </section>
  )
}
