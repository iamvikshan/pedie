"use client"

import { ConditionBadge } from "@/app/(store)/_components/condition-badge"
import { getDisplayPricing } from "@/lib/format/price"
import { formatPrice } from "@/lib/format"
import type { BagItemRow } from "./bag-drawer"
import { Button } from "@components/ui/button"
import Image from "next/image"
import { TbMinus, TbPhoto, TbPlus, TbTrash } from "react-icons/tb"
import { useCallback } from "react"

export type BagItemProps = {
  item: BagItemRow
  onUpdateQuantity: (orderItemId: string, quantity: number) => void
  onRemove: (orderItemId: string) => void
}

const MIN_QTY = 1
const MAX_QTY = 5

export function BagItem({ item, onUpdateQuantity, onRemove }: BagItemProps) {
  const productName = item.product_variant_name ?? "Refurbished Device"
  const imageUrl = item.offer_images?.[0]

  const ui = getDisplayPricing({
    price: item.price ?? 0,
    list_price: item.list_price,
    msrp: item.msrp,
    primary_badge_type: null,
    primary_badge_pct: null,
  })

  const orderItemId = item.order_item_id
  const quantity = item.quantity ?? 1

  const handleDecrement = useCallback(() => {
    if (orderItemId && quantity > MIN_QTY) {
      onUpdateQuantity(orderItemId, quantity - 1)
    }
  }, [orderItemId, quantity, onUpdateQuantity])

  const handleIncrement = useCallback(() => {
    if (orderItemId && quantity < MAX_QTY) {
      onUpdateQuantity(orderItemId, quantity + 1)
    }
  }, [orderItemId, quantity, onUpdateQuantity])

  const handleRemoveClick = useCallback(() => {
    if (orderItemId) {
      onRemove(orderItemId)
    }
  }, [orderItemId, onRemove])

  return (
    <div className='group relative flex items-center gap-4 rounded-3xl border border-border/50 bg-surface p-3 transition-all hover:border-border hover:shadow-sm'>
      {/* Image Squircle */}
      <div className='relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-2xl bg-surface-variant/50 p-2'>
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={`Refurbished ${productName} in bag`}
            fill
            className='object-contain p-1 mix-blend-multiply dark:mix-blend-normal transition-transform duration-500 group-hover:scale-110'
            sizes='72px'
          />
        ) : (
          <div className='flex h-full w-full items-center justify-center text-ink-muted/50'>
            <TbPhoto className='h-6 w-6' aria-hidden='true' />
          </div>
        )}
      </div>

      {/* Details Stack */}
      <div className='flex flex-1 flex-col justify-center gap-1.5'>
        {/* Title: in the bag, the item is a fixed line — no hover color shift
            (that behavior belongs to product cards on the storefront). */}
        <h3 className='line-clamp-1 text-sm font-bold text-ink'>
          {productName}
        </h3>

        {/* Pills / Badges */}
        <div className='flex flex-wrap items-center gap-1.5'>
          {item.condition && (
            <ConditionBadge condition={item.condition} variant='circle' />
          )}

          {(item.storage !== null || item.color !== null) && (
            <span className='flex h-6 items-center rounded-full border border-border/50 bg-surface-variant px-2.5 text-[10px] font-medium text-ink-muted'>
              {[item.storage, item.color].filter(Boolean).join(" • ")}
            </span>
          )}

          {item.offer_type === "preorder" && (
            // Preorder is informational (blue-info), not a warning. The old
            // `text-warning-dark` class resolved to an undefined CSS var and
            // fell back to browser default (visible as red-ish in Chrome).
            <span className='flex h-6 items-center rounded-full bg-info/10 px-2.5 text-[10px] font-bold text-info'>
              Preorder
            </span>
          )}
        </div>

        {/* Quantity Stepper — replaces native <select>. The native option:checked
            highlight in Chrome/macOS renders as bright magenta, which is off the
            palette entirely (see DESIGN.md). A custom stepper is more premium
            (Apple/Stripe register) and gives mono numerics as DESIGN.md mandates
            for stock quantities. */}
        <div className='mt-1 flex items-center gap-2'>
          <span className='text-[10px] font-semibold uppercase tracking-wider text-ink-muted'>
            Qty:
          </span>
          <div className='inline-flex h-7 items-center gap-1 rounded-full border border-border/50 bg-surface-variant/50 px-1'>
            <button
              type='button'
              onClick={handleDecrement}
              disabled={quantity <= MIN_QTY}
              aria-label={`Decrease quantity of ${productName}`}
              className='flex h-5 w-5 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-40'
            >
              <TbMinus className='h-3 w-3' />
            </button>
            <span
              aria-live='polite'
              className='min-w-[1.25rem] text-center font-mono text-xs font-bold text-ink tabular-nums'
            >
              {quantity}
            </span>
            <button
              type='button'
              onClick={handleIncrement}
              disabled={quantity >= MAX_QTY}
              aria-label={`Increase quantity of ${productName}`}
              className='flex h-5 w-5 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-40'
            >
              <TbPlus className='h-3 w-3' />
            </button>
          </div>
        </div>
      </div>

      {/* Price & Action Stack */}
      <div className='flex flex-col items-end gap-2 pr-1'>
        <div className='flex flex-col items-end leading-none'>
          <span className='text-sm font-extrabold text-ink font-mono'>
            {formatPrice(ui.displayPrice)}
          </span>
          {ui.strikethroughPrice && (
            <span className='mt-1 text-[10px] font-medium text-ink-muted line-through font-mono'>
              {formatPrice(ui.strikethroughPrice)}
            </span>
          )}
        </div>

        {/* Integrated Delete Button */}
        <Button
          type='button'
          onClick={handleRemoveClick}
          variant='ghost'
          size='icon'
          className='text-ink-muted hover:text-error hover:bg-error/10'
          aria-label={`Remove ${productName} from bag`}
        >
          <TbTrash className='h-3.5 w-3.5' aria-hidden='true' />
        </Button>
      </div>
    </div>
  )
}
