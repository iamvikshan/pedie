"use client"

import { ConditionBadge } from "@/app/(store)/_components/condition-badge"
import { getDisplayPricing } from "@/lib/format/price"
import { formatPrice } from "@/lib/format"
import type { BagItemRow } from "./bag-drawer"
import { Button } from "@/components/ui/button"
import Image from "next/image"
import { IconPhoto, IconTrash } from "@tabler/icons-react"
import { useCallback } from "react"

export type BagItemProps = {
  item: BagItemRow
  onRemove: (orderItemId: string) => void
}

export function BagItem({ item, onRemove }: BagItemProps) {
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

  const handleRemoveClick = useCallback(() => {
    if (orderItemId) {
      onRemove(orderItemId)
    }
  }, [orderItemId, onRemove])

  return (
    <div className='group relative flex items-center gap-4 rounded-3xl border border-border bg-card p-3 transition-all hover:border-border hover:shadow-xs'>
      {/* Image Container */}
      <div className='relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-2xl bg-muted p-2'>
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={`Refurbished ${productName} in bag`}
            fill
            className='object-contain p-1 mix-blend-multiply dark:mix-blend-normal transition-transform duration-500 group-hover:scale-110'
            sizes='72px'
          />
        ) : (
          <div className='flex h-full w-full items-center justify-center text-muted-foreground/50'>
            <IconPhoto className='size-6' aria-hidden='true' />
          </div>
        )}
      </div>

      {/* Details Stack */}
      <div className='flex flex-1 flex-col justify-center gap-1.5'>
        <h3 className='line-clamp-1 text-sm font-bold text-foreground'>
          {productName}
        </h3>

        {/* Pills / Badges */}
        <div className='flex flex-wrap items-center gap-1.5'>
          {item.condition && (
            <ConditionBadge condition={item.condition} variant='circle' />
          )}

          {(item.storage !== null || item.color !== null) && (
            <span className='flex h-6 items-center rounded-full border border-border bg-muted px-2.5 text-[10px] font-medium text-muted-foreground'>
              {[item.storage, item.color].filter(Boolean).join(" • ")}
            </span>
          )}
        </div>
      </div>

      {/* Price & Action Stack */}
      <div className='flex flex-col items-end gap-2 pr-1'>
        <div className='flex flex-col items-end leading-none'>
          <span className='text-sm font-extrabold text-foreground font-mono'>
            {formatPrice(ui.displayPrice)}
          </span>
          {ui.strikethroughPrice && (
            <span className='mt-1 text-[10px] font-medium text-muted-foreground line-through font-mono'>
              {formatPrice(ui.strikethroughPrice)}
            </span>
          )}
        </div>

        {/* Integrated Delete Button */}
        <Button
          type='button'
          onClick={handleRemoveClick}
          variant='ghost'
          size='icon-sm'
          className='text-muted-foreground hover:text-destructive hover:bg-destructive/10'
          aria-label={`Remove ${productName} from bag`}
        >
          <IconTrash className='size-3.5' aria-hidden='true' />
        </Button>
      </div>
    </div>
  )
}
