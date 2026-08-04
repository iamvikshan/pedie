"use client"

import { ProductStack } from "./product-stack"
import type { OfferSiblingGroup } from "@schemas/offers"
import { BagSummary } from "./bag-summary"
import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@components/ui/accordion"
import { buttonVariants } from "@components/ui/button-variants"
import Link from "next/link"
import { cn } from "@utils/cn"
import { IconLoader2 } from "@tabler/icons-react"
import { removeOrderItem } from "@lib/actions/orders"
import { useRouter } from "next/navigation"
import {
  useOptimistic,
  useTransition,
  useCallback,
  useMemo,
  useState,
} from "react"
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
 * One shared empty group. A fresh object per render is a new prop identity, so
 * every stack whose product has no siblings would re-render on any bag change.
 */
const NO_UNITS: OfferSiblingGroup = { units: [], remaining: 0, more: null }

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
  const bagType = bag.order.bag_type
  const [expanded, setExpanded] = useState(defaultExpanded)

  // Stable identity, so the accordion is not handed a fresh array every render.
  const openValue = useMemo(
    () => (expanded ? [bagType] : []),
    [expanded, bagType],
  )
  const handleOpenChange = useCallback((value: unknown) => {
    if (Array.isArray(value)) setExpanded(value.length > 0)
  }, [])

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
    <section className='flex flex-col border-b border-border/40 pb-2 last:border-0'>
      {/* An Accordion, not a Button wearing `h-auto p-0`. Stripping a Button of
          its own shape dismantles the primitive, and the base
          `whitespace-nowrap` then fights a long bag label.

          Safe here despite the note about disclosures in this drawer: the
          drawer body is `min-h-0 flex-1 overflow-y-auto` and the subtotal sits
          INSIDE that scroller, so expanding scrolls rather than covering it —
          measured. The bug that warning describes was a disclosure per unit
          inside a fixed-height track, which is not this. */}
      <Accordion value={openValue} onValueChange={handleOpenChange}>
        <AccordionItem value={bagType} className='border-b-0'>
          <AccordionTrigger className='py-2 text-xs font-bold uppercase tracking-wider text-muted-foreground'>
            <span className='flex items-center gap-2'>
              {BAG_LABEL[bagType] ?? bagType} Bag
              <Badge variant='secondary' size='sm' className='rounded-full'>
                {count}
              </Badge>
            </span>
          </AccordionTrigger>

          <AccordionPanel className='pt-2 pb-4'>
            <div className='flex flex-col gap-4'>
              <div className='flex flex-col gap-4'>
                {groups.map(group => (
                  <ProductStack
                    key={group[0]?.product_id ?? group[0]?.order_item_id}
                    items={group}
                    group={bag.siblings[group[0]?.product_id ?? ""] ?? NO_UNITS}
                    acceptsAdditions={acceptsAdditions}
                    onRemove={handleRemove}
                    onClose={onClose}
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
            </div>
          </AccordionPanel>
        </AccordionItem>
      </Accordion>
    </section>
  )
}
