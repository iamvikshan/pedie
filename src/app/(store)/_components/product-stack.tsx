"use client"

import { useCallback, useState } from "react"
import { TbChevronDown, TbPlus, TbStack2 } from "react-icons/tb"
import { Button } from "@components/ui/banned-button"
import { BagItem } from "./bag-item"
import { SiblingPicker } from "./sibling-picker"
import type { BagItemRow } from "./bag-drawer"

type ProductStackProps = {
  items: BagItemRow[]
  onRemove: (orderItemId: string) => void
}

/**
 * One product's units in the bag. Because every offer is a unique physical
 * unit (order_items UNIQUE(order_id, offer_id)), multiple units of the same
 * product are distinct lines — we group them into a 3D-layered stack (anchor
 * on top, siblings peeking behind) that expands on tap. The stack owns the
 * "add a similar unit" entry point, which opens the DB-ranked sibling picker
 * seeded from the anchor line.
 */
export function ProductStack({ items, onRemove }: ProductStackProps) {
  const [expanded, setExpanded] = useState(false)
  const [picking, setPicking] = useState(false)

  const toggle = useCallback(() => {
    setExpanded(e => !e)
  }, [])
  const openPicker = useCallback(() => {
    setPicking(true)
  }, [])
  const closePicker = useCallback(() => {
    setPicking(false)
  }, [])

  const anchor = items[0]
  if (!anchor) return null

  const anchorId = anchor.order_item_id
  const count = items.length
  const isStack = count > 1
  const productName = anchor.product_variant_name ?? "this product"

  return (
    <div className='flex flex-col gap-2.5'>
      {!isStack || expanded ? (
        // Single unit, or an expanded stack: a plain vertical list.
        <div className='flex flex-col gap-2.5'>
          {items.map(item => (
            <BagItem
              key={item.order_item_id ?? item.offer_id}
              item={item}
              onRemove={onRemove}
            />
          ))}
        </div>
      ) : (
        // Collapsed stack: anchor on top with layered peekers behind it.
        <button
          type='button'
          onClick={toggle}
          aria-expanded={false}
          aria-label={`Expand ${count} units of ${productName}`}
          className='relative block w-full text-left'
        >
          <div
            aria-hidden='true'
            className='absolute inset-x-3 top-0 h-full translate-y-[10px] scale-[0.965] rounded-3xl border border-border/40 bg-surface-variant/50'
          />
          {count > 2 && (
            <div
              aria-hidden='true'
              className='absolute inset-x-6 top-0 h-full translate-y-[18px] scale-[0.93] rounded-3xl border border-border/30 bg-surface-variant/30'
            />
          )}
          <div className='relative'>
            <BagItem item={anchor} onRemove={onRemove} />
          </div>
          <span className='absolute right-3 top-3 z-10 flex items-center gap-1 rounded-full bg-ink/85 px-2 py-0.5 text-[10px] font-bold text-surface'>
            <TbStack2 className='h-3 w-3' />
            {count}
          </span>
        </button>
      )}

      <div className='flex items-center justify-between gap-2 px-1'>
        {isStack ? (
          <button
            type='button'
            onClick={toggle}
            aria-expanded={expanded}
            className='flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-ink-muted transition-colors hover:text-ink'
          >
            <TbChevronDown
              className={`h-3.5 w-3.5 transition-transform ${expanded ? "rotate-180" : ""}`}
            />
            {expanded ? "Collapse" : `Show ${count} units`}
          </button>
        ) : (
          <span aria-hidden='true' />
        )}

        {!picking && (
          <Button
            variant='secondary'
            size='sm'
            onClick={openPicker}
            leadingIcon={<TbPlus className='h-4 w-4' />}
            className='text-xs'
          >
            Add a similar unit
          </Button>
        )}
      </div>

      {picking && anchorId && (
        <SiblingPicker
          anchorOrderItemId={anchorId}
          productName={productName}
          onClose={closePicker}
          onAdded={closePicker}
        />
      )}
    </div>
  )
}
