"use client"

import { ConditionBadge } from "@/app/(store)/_components/condition-badge"
import { getDisplayPricing } from "@/lib/format/price"
import { formatPrice } from "@/lib/format"
import { getCdnUrl } from "@/lib/utils/asset"
import type { ActiveOrderItemRow } from "./active-order-drawer"
import { Button } from "@components/ui/button"
import Image from "next/image"
import { TbPhoto, TbTrash } from "react-icons/tb"
import { useCallback } from "react"

export type ActiveOrderItemProps = {
  item: ActiveOrderItemRow
  onUpdateQuantity: (orderItemId: string, quantity: number) => void
  onRemove: (orderItemId: string) => void
}

export function ActiveOrderItem({
  item,
  onUpdateQuantity,
  onRemove,
}: ActiveOrderItemProps) {
  const productName = item.product_variant_name ?? "Refurbished Device"
  const imageUrl = getCdnUrl(item.offer_images?.[0] ?? null)

  const ui = getDisplayPricing({
    price: item.price ?? 0,
    list_price: item.list_price,
    msrp: item.msrp,
    primary_badge_type: null,
    primary_badge_pct: null,
  })

  const orderItemId = item.order_item_id
  const quantity = item.quantity ?? 1

  const handleQtyChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      if (orderItemId) {
        onUpdateQuantity(orderItemId, Number(e.target.value))
      }
    },
    [orderItemId, onUpdateQuantity],
  )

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
            alt={`Refurbished ${productName} in active order`}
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
        <h3 className='line-clamp-1 text-sm font-bold text-ink transition-colors group-hover:text-primary'>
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
            <span className='flex h-6 items-center rounded-full bg-warning/10 px-2.5 text-[10px] font-bold text-warning-dark'>
              Preorder
            </span>
          )}
        </div>

        {/* Quantity Select */}
        <div className='mt-1 flex items-center gap-2'>
          <span className='text-[10px] font-semibold text-ink-muted uppercase tracking-wider'>
            Qty:
          </span>
          <select
            value={quantity}
            onChange={handleQtyChange}
            className='h-6 rounded-lg border border-border/50 bg-surface px-1 text-[11px] font-bold text-ink transition-colors hover:border-border focus:border-primary focus:outline-none'
          >
            {[1, 2, 3, 4, 5].map(q => (
              <option key={q} value={q}>
                {q}
              </option>
            ))}
          </select>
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
          aria-label={`Remove ${productName} from active order`}
        >
          <TbTrash className='h-3.5 w-3.5' aria-hidden='true' />
        </Button>
      </div>
    </div>
  )
}
