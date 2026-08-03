"use client"

import { useCallback, useEffect, useState, useTransition } from "react"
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
import { addOrderItem, getOfferSiblings } from "@lib/actions/orders"
import type { OfferSibling } from "@schemas/offers"
import { useToastStore } from "@/store/toastStore"
import { AvailableUnit } from "./available-unit"
import { BagItem } from "./bag-item"
import type { BagItemRow } from "./bag-drawer"

type ProductStackProps = {
  items: BagItemRow[]
  onRemove: (orderItemId: string) => void
}

/**
 * Every unit of one offer the shopper could be holding: the ones in their bag,
 * then the ones still available, in a single scroll-snap track.
 *
 * ONE TRACK, TWO SEGMENTS. Swiping from what you have into what you could have
 * crosses no interaction boundary — there is no mode, no toggle, and no button
 * that opens a second picker. Fixed height, so nothing below moves when the
 * shopper pages, and the peeking neighbour is the cue that the track continues.
 *
 * The segments are told apart by the SHAPE of the card, not by an icon: owned
 * units are filled rows carrying a line total, available units are outlined
 * with an "add for" price. See `available-unit.tsx` for why that separation
 * carries the safety argument.
 *
 * Sequential paging suits this because the units are identical in offer,
 * condition and price — the shopper is confirming which unit they get, not
 * comparing options. Comparison is the PDP's job, which is why that surface
 * expands out of flow instead.
 */
export function ProductStack({ items, onRemove }: ProductStackProps) {
  const anchor = items[0]
  const productName = anchor?.product_variant_name ?? "this product"
  const { available, isAdding, add } = useAvailableUnits(
    anchor?.offer_id,
    productName,
  )

  if (!anchor) return null

  const ownedCount = items.length
  const total = ownedCount + available.length

  // One unit and nothing to add is not a stack. No chrome for it.
  if (total === 1) return <BagItem item={anchor} onRemove={onRemove} />

  return (
    <Carousel
      count={total}
      label={`${productName}: ${ownedCount.toString()} in your bag, ${available.length.toString()} available`}
    >
      <SegmentedTrack
        items={items}
        available={available}
        productName={productName}
        onRemove={onRemove}
        onAdd={add}
        isAdding={isAdding}
      />
    </Carousel>
  )
}

type SegmentedTrackProps = {
  items: BagItemRow[]
  available: OfferSibling[]
  productName: string
  onRemove: (orderItemId: string) => void
  onAdd: (offerId: string) => void
  isAdding: boolean
}

/**
 * Inside the provider because the header and the indicator both need the live
 * index, and `useCarousel` only resolves under `<Carousel>`.
 */
function SegmentedTrack({
  items,
  available,
  productName,
  onRemove,
  onAdd,
  isAdding,
}: SegmentedTrackProps) {
  const { index, count, goTo } = useCarousel()
  const ownedCount = items.length

  return (
    <div className='flex flex-col gap-2'>
      {/* The header states the split, which is the one thing a bare count
          cannot. Placed above the track so the shopper knows the seam is
          coming before they reach it. */}
      <p className='px-1 text-[11px] font-semibold tracking-wide text-muted-foreground'>
        <span className='text-foreground'>{ownedCount} in your bag</span>
        {available.length > 0 &&
          ` · ${available.length.toString()} more available`}
      </p>

      {/* The track takes the FULL width and the controls sit in their own row
          below. Flanking the card with step buttons costs about 70px, which in
          a ~400px drawer squeezes a bag row until the price wraps and the
          remove control clips — measured at that width. */}
      <CarouselTrack className='gap-2'>
        {items.map((item, i) => (
          <CarouselItem key={item.order_item_id ?? item.offer_id} peek>
            <div
              // INTENTIONAL: each slide announces itself as a named group,
              // which the test contracts on; the tags this rule prefers
              // (fieldset, hgroup) do not fit a carousel slide.
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
              role='group'
              aria-label={`In your bag: ${productName}, unit ${(i + 1).toString()} of ${ownedCount.toString()}`}
            >
              <BagItem item={item} onRemove={onRemove} />
            </div>
          </CarouselItem>
        ))}

        {available.map((unit, i) => (
          <CarouselItem key={unit.offer_id} peek>
            <div
              // INTENTIONAL: each slide announces itself as a named group,
              // which the test contracts on; the tags this rule prefers
              // (fieldset, hgroup) do not fit a carousel slide.
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
              role='group'
              aria-label={`Available to add: ${productName}, option ${(i + 1).toString()} of ${available.length.toString()}`}
            >
              <AvailableUnit
                unit={unit}
                productName={productName}
                onAdd={onAdd}
                isAdding={isAdding}
              />
            </div>
          </CarouselItem>
        ))}
      </CarouselTrack>

      {/* Step controls at the row's EDGES, indicator centred between them. */}
      <div className='flex items-center gap-2 px-1'>
        <CarouselPrev variant='ghost' size='icon-sm' />
        <CarouselIndicator
          count={count}
          activeIndex={index}
          onSelect={goTo}
          label={`${ownedCount.toString()} in your bag, ${available.length.toString()} available`}
          {...(available.length > 0 ? { seamAt: ownedCount } : {})}
          dotLabel={dotLabelFor(ownedCount, available.length)}
          className='flex-1 justify-center'
        />
        <CarouselNext variant='ghost' size='icon-sm' />
      </div>

      <CarouselStatus />
    </div>
  )
}

/**
 * Which side of the seam a dot points at, spoken rather than shown. A shopper
 * driving the indicator from the keyboard gets the same warning the card shapes
 * give everyone else.
 */
function dotLabelFor(ownedCount: number, availableCount: number) {
  return (i: number) =>
    i < ownedCount
      ? `Go to unit ${(i + 1).toString()} in your bag`
      : `Go to available unit ${(i - ownedCount + 1).toString()} of ${availableCount.toString()}`
}

/**
 * The units of this product the shopper does NOT already hold, and the action
 * that adds one.
 *
 * Anchored on the OFFER, which is what makes this reusable: the PDP asks the
 * same question with no bag line to anchor on. The RPC returns the whole group
 * annotated with the caller's own `order_item_id`, so "not already mine" is the
 * DB's answer, not a second reckoning of bag state here. A surface that
 * recomputed what is in the bag would be a second bag.
 *
 * Fetched on mount rather than behind a control, because the point of one track
 * is that the shopper never asks for the second segment — they swipe into it.
 * The track grows once the answer arrives, long before a thumb reaches the end
 * of the owned cards, and until then the header reports only what is in the bag.
 */
function useAvailableUnits(
  anchorOfferId: string | null | undefined,
  productName: string,
) {
  const [available, setAvailable] = useState<OfferSibling[]>([])
  const [isAdding, startAdding] = useTransition()
  const addToast = useToastStore(s => s.addToast)

  useEffect(() => {
    if (!anchorOfferId) return
    const controller = new AbortController()
    void (async () => {
      const res = await getOfferSiblings(anchorOfferId)
      if (controller.signal.aborted) return
      if (!res.success) {
        console.warn({
          action: "useAvailableUnits.getOfferSiblings",
          offerId: anchorOfferId,
          productName,
          error: res.error,
        })
        return
      }
      // The owned side is already on screen from the bag view, which carries
      // the price the shopper is actually being charged. These rows carry the
      // live asking price, so they are only ever the free side.
      setAvailable(res.siblings.filter(u => u.order_item_id === null))
    })()
    return () => {
      controller.abort()
    }
  }, [anchorOfferId, productName])

  const add = useCallback(
    (offerId: string) => {
      startAdding(async () => {
        const res = await addOrderItem(offerId)
        if (res.success) {
          addToast({
            title: "Unit added",
            description: `Another ${productName} was added to your bag.`,
            type: "success",
          })
          // The bag revalidates, so the added unit arrives as an owned card on
          // the next render. Dropping it here keeps the two segments from
          // showing the same unit twice in the meantime.
          setAvailable(prev => prev.filter(u => u.offer_id !== offerId))
        } else {
          addToast({
            title: "Couldn't add unit",
            description: res.error || "An unexpected error occurred.",
            type: "error",
          })
        }
      })
    },
    [productName, addToast],
  )

  return { available, isAdding, add }
}
