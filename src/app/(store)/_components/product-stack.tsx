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
import Link from "next/link"
import { IconArrowRight } from "@tabler/icons-react"
import type { OfferSibling, OfferSiblingGroup } from "@schemas/offers"
import { useToastStore } from "@/store/toastStore"
import { AvailableUnit } from "./available-unit"
import { BagItem } from "./bag-item"
import type { BagItemRow } from "./bag-drawer"

type ProductStackProps = {
  items: BagItemRow[]
  /**
   * The capped group from the database: every owned unit (annotated with its
   * `order_item_id`), as much of the available tail as the cap allows, and
   * where the rest live.
   */
  group: OfferSiblingGroup
  /**
   * Whether this bag can still take units. A bag frozen for payment cannot:
   * `add_to_bag` raises `Order is not a bag` against it, so an Add control
   * here could only ever fail.
   */
  acceptsAdditions: boolean
  onRemove: (orderItemId: string) => void
  /** Following the pointer leaves the drawer, so the drawer should close. */
  onClose: () => void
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
  group,
  acceptsAdditions,
  onRemove,
  onClose,
}: ProductStackProps) {
  const anchor = items[0]
  const productName = anchor?.product_variant_name ?? "this product"

  // The owned side is already on screen from the bag view, which carries the
  // price the shopper is actually being charged. These rows carry the live
  // asking price, so only the unclaimed ones belong in the second segment —
  // and only when this bag can actually take them.
  const available = useMemo(
    () =>
      acceptsAdditions ? group.units.filter(u => u.order_item_id === null) : [],
    [group.units, acceptsAdditions],
  )
  const { isAdding, add } = useAddUnit(productName)

  if (!anchor) return null

  const ownedCount = items.length
  // The database left units out, so the last slide is the way to them.
  const more = group.more
  const total = ownedCount + available.length + (more ? 1 : 0)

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
        more={more}
        productName={productName}
        onRemove={onRemove}
        onAdd={add}
        onClose={onClose}
        isAdding={isAdding}
      />
    </Carousel>
  )
}

/**
 * THE LAST SLIDE, and the admission that this is not the surface for comparing.
 *
 * Past a handful of units the bag starts becoming a product page in a column
 * half the width, so it stops and points at the page that exists for exactly
 * this. By the time a shopper is in the bag they have already compared; what
 * they need here is "you own this" and "you could also take that". Wanting to
 * weigh ten units is wanting the PDP.
 *
 * It quotes NO COUNT. The bag's group spans the whole product — cousins and
 * beyond — while the PDP's own stack is one exact configuration, so a number
 * promised here would not be the number found there. The destination is the
 * first unit the cap dropped, so it opens on something unseen with an Add.
 */
function MoreUnits({
  more,
  productName,
  onClose,
}: {
  more: NonNullable<OfferSiblingGroup["more"]>
  productName: string
  onClose: () => void
}) {
  return (
    <Link
      href={`/products/${encodeURIComponent(more.product_slug)}?sku=${encodeURIComponent(more.sku)}`}
      onClick={onClose}
      className='flex h-full min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-border bg-muted/30 p-3 text-center transition-colors hover:border-foreground/30 hover:bg-muted/60'
      aria-label={`See all options for ${productName}`}
    >
      <span className='flex items-center gap-1 text-sm font-bold text-foreground'>
        See all options
        <IconArrowRight className='size-4' aria-hidden='true' />
      </span>
      <span className='text-[11px] font-medium text-muted-foreground'>
        On the product page
      </span>
    </Link>
  )
}

type SegmentedTrackProps = {
  items: BagItemRow[]
  available: OfferSibling[]
  more: OfferSiblingGroup["more"]
  productName: string
  onRemove: (orderItemId: string) => void
  onAdd: (offerId: string) => void
  onClose: () => void
  isAdding: boolean
}

/**
 * Inside the provider because the header and the indicator both need the live
 * index, and `useCarousel` only resolves under `<Carousel>`.
 */
function SegmentedTrack({
  items,
  available,
  more,
  productName,
  onRemove,
  onAdd,
  onClose,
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

        {more && (
          <CarouselItem key='more' peek>
            <MoreUnits
              more={more}
              productName={productName}
              onClose={onClose}
            />
          </CarouselItem>
        )}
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
          dotLabel={dotLabelFor(ownedCount, available.length, more !== null)}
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
function dotLabelFor(
  ownedCount: number,
  availableCount: number,
  hasMore: boolean,
) {
  return (i: number) => {
    if (i < ownedCount) return `Go to unit ${(i + 1).toString()} in your bag`
    const offset = i - ownedCount
    // The pointer is the last slide and is not a unit. Counting it as one made
    // the final dot announce "available unit 4 of 3" — a dot promising a unit
    // that is not there, to the one shopper who cannot see it is a link.
    if (hasMore && offset >= availableCount) return "Go to all options"
    return `Go to available unit ${(offset + 1).toString()} of ${availableCount.toString()}`
  }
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
