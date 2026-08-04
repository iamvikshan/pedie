"use client"

import { useCallback, useMemo, useTransition } from "react"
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
import { addOrderItem } from "@lib/actions/orders"
import { useRouter } from "next/navigation"
import type { OfferSibling } from "@schemas/offers"
import { useToastStore } from "@/store/toastStore"
import { AvailableUnit } from "./available-unit"
import { BagItem } from "./bag-item"
import type { BagItemRow } from "./bag-drawer"

type ProductStackProps = {
  items: BagItemRow[]
  /**
   * Every unit of this product, the shopper's own included, as the bag query
   * returned it. Owned units are annotated with their `order_item_id`.
   */
  units: OfferSibling[]
  /**
   * Whether this bag can still take units. A bag frozen for payment cannot:
   * `add_to_bag` raises `Order is not a bag` against it, so an Add control
   * here could only ever fail.
   */
  acceptsAdditions: boolean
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
export function ProductStack({
  items,
  units,
  acceptsAdditions,
  onRemove,
}: ProductStackProps) {
  const anchor = items[0]
  const productName = anchor?.product_variant_name ?? "this product"

  // The owned side is already on screen from the bag view, which carries the
  // price the shopper is actually being charged. These rows carry the live
  // asking price, so only the unclaimed ones belong in the second segment —
  // and only when this bag can actually take them.
  const available = useMemo(
    () => (acceptsAdditions ? units.filter(u => u.order_item_id === null) : []),
    [units, acceptsAdditions],
  )
  const { isAdding, add } = useAddUnit(productName)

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
          {...(available.length > 0 ? { seams: [ownedCount] } : {})}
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
 * Adding one of the unclaimed units.
 *
 * There is no read here: the group arrives with the bag, so the stack renders
 * complete on first paint instead of growing under the shopper, and a drawer
 * holding N products costs one query rather than N.
 */
function useAddUnit(productName: string) {
  const [isAdding, startAdding] = useTransition()
  const router = useRouter()
  const addToast = useToastStore(s => s.addToast)

  const add = useCallback(
    (offerId: string) => {
      startAdding(async () => {
        const res = await addOrderItem(offerId)
        if (res.success) {
          // The unit has to appear in this very drawer, and the action no
          // longer revalidates on the caller's behalf.
          router.refresh()
          addToast({
            title: "Unit added",
            description: `Another ${productName} was added to your bag.`,
            type: "success",
          })
        } else {
          addToast({
            title: "Couldn't add unit",
            description: res.error || "An unexpected error occurred.",
            type: "error",
          })
        }
      })
    },
    [productName, addToast, router],
  )

  return { isAdding, add }
}
