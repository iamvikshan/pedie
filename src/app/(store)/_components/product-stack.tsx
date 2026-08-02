"use client"

import { Badge } from "@components/ui/badge"

import { useCallback, useState } from "react"
import { IconPlus, IconStack2 } from "@tabler/icons-react"
import { Button } from "@components/ui/button"
import {
  Carousel,
  CarouselItem,
  CarouselNext,
  CarouselPrev,
  CarouselStatus,
  CarouselTrack,
  useCarousel,
} from "@components/particles/carousel"
import { CarouselIndicator } from "@components/particles/carousel-indicator"
import { BagItem } from "./bag-item"
import { SiblingPicker } from "./sibling-picker"
import type { BagItemRow } from "./bag-drawer"

type ProductStackProps = {
  items: BagItemRow[]
  onRemove: (orderItemId: string) => void
}

/**
 * Several units of the SAME offer in the bag, as a carousel.
 *
 * It used to be an expand/collapse: a `Button` wrapping the whole card with two
 * absolutely-positioned ghost `div`s faking depth behind it, and a "Show N
 * units" toggle that expanded into a vertical list. Three things were wrong
 * with that. The Button base carries `whitespace-nowrap` and centring, so a
 * long product name could not wrap and overflowed the drawer; the ghost layers
 * mis-anchored against the collapsed height and painted over the subtotal; and
 * expanding in flow inside a fixed-height drawer pushed everything below it
 * down.
 *
 * A carousel removes that whole bug class rather than fixing instances: fixed
 * height, no layout shift, and the peeking neighbour IS the stack cue, so the
 * fake depth is not needed. Sequential paging is the right interaction here
 * because these units are IDENTICAL in offer, condition and price — the
 * shopper is confirming which unit they get, not comparing options. (Comparison
 * is the PDP's job, which is why that surface expands out of flow instead.)
 */
export function ProductStack({ items, onRemove }: ProductStackProps) {
  const [picking, setPicking] = useState(false)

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
  const productName = anchor.product_variant_name ?? "this product"

  return (
    <div className='flex flex-col gap-2.5'>
      {count > 1 ? (
        <Carousel count={count} label={`${count} units of ${productName}`}>
          <StackTrack items={items} count={count} onRemove={onRemove} />
        </Carousel>
      ) : (
        <BagItem item={anchor} onRemove={onRemove} />
      )}

      <div className='flex items-center justify-end px-1'>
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

/**
 * Inside the provider because the count badge and indicator both need the live
 * index, and `useCarousel` only resolves under `<Carousel>`.
 */
function StackTrack({
  items,
  count,
  onRemove,
}: {
  items: BagItemRow[]
  count: number
  onRemove: (orderItemId: string) => void
}) {
  const { index, goTo } = useCarousel()

  return (
    <div className='flex flex-col gap-2'>
      {/* The track takes the FULL width. Flanking the card with Buttons B costs
          about 70px, which in a ~400px drawer squeezes a bag row until the
          price wraps and the remove control clips — measured. So the controls
          sit in their own row below: still Buttons B (non-overlay, one at each
          end of the row), just not wrapped around a container too narrow to
          afford them. */}
      <CarouselTrack className='gap-2'>
        {items.map(item => (
          <CarouselItem key={item.order_item_id ?? item.offer_id} peek>
            <BagItem item={item} onRemove={onRemove} />
          </CarouselItem>
        ))}
      </CarouselTrack>

      <div className='flex items-center gap-2 px-1'>
        {/* Peek says there is more; the badge says how many. It sits beside the
            controls rather than on the card, where it covered the price. */}
        <Badge
          size='sm'
          className='shrink-0 rounded-full bg-foreground/85 text-background'
        >
          <IconStack2 className='size-3' />
          {count}
        </Badge>

        <CarouselIndicator
          count={count}
          activeIndex={index}
          onSelect={goTo}
          label={`${count} units`}
          className='flex-1 justify-center'
        />

        <CarouselPrev variant='ghost' size='icon-sm' />
        <CarouselNext variant='ghost' size='icon-sm' />
      </div>

      <CarouselStatus />
    </div>
  )
}
