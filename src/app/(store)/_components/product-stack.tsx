"use client"

import { Badge } from "@components/ui/badge"

import { useCallback, useState } from "react"
import { IconChevronDown, IconPlus, IconStack2 } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { BagItem } from "./bag-item"
import { SiblingPicker } from "./sibling-picker"
import type { BagItemRow } from "./bag-drawer"

type ProductStackProps = {
  items: BagItemRow[]
  onRemove: (orderItemId: string) => void
}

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
        <Button
          variant='ghost'
          onClick={toggle}
          aria-expanded={false}
          aria-label={`Expand ${count} units of ${productName}`}
          className='relative block w-full text-left p-0 h-auto hover:bg-transparent'
        >
          <div
            aria-hidden='true'
            className='absolute inset-x-3 top-0 h-full translate-y-[10px] scale-[0.965] rounded-3xl border border-border/40 bg-muted/50'
          />
          {count > 2 && (
            <div
              aria-hidden='true'
              className='absolute inset-x-6 top-0 h-full translate-y-[18px] scale-[0.93] rounded-3xl border border-border/30 bg-muted/30'
            />
          )}
          <div className='relative'>
            <BagItem item={anchor} onRemove={onRemove} />
          </div>
          <Badge
            size='sm'
            className='absolute right-3 top-3 z-10 rounded-full bg-foreground/85 text-background'
          >
            <IconStack2 className='size-3' />
            {count}
          </Badge>
        </Button>
      )}

      <div className='flex items-center justify-between gap-2 px-1'>
        {isStack ? (
          <Button
            variant='ghost'
            size='sm'
            onClick={toggle}
            aria-expanded={expanded}
            className='flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-foreground h-auto p-0 hover:bg-transparent'
          >
            <IconChevronDown
              className={`size-3.5 transition-transform ${expanded ? "rotate-180" : ""}`}
            />
            {expanded ? "Collapse" : `Show ${count} units`}
          </Button>
        ) : (
          <span aria-hidden='true' />
        )}

        {!picking && (
          <Button
            variant='secondary'
            size='sm'
            onClick={openPicker}
            className='text-xs gap-1'
          >
            <IconPlus className='size-4' />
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
