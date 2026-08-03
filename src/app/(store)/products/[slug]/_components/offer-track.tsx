"use client"

import { useCallback, useEffect, useMemo, useRef } from "react"
import Image from "next/image"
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
import { Badge } from "@components/ui/badge"
import { Label } from "@components/ui/label"
import { Radio, RadioGroup } from "@components/ui/radio-group"
import { formatPrice } from "@lib/format"
import type { activeOfferSchema } from "@schemas/offers"
import type { z } from "@schemas/supazod"
import { useBagContentsStore } from "@/store/bagContentsStore"
import { cn } from "@utils/cn"

type Offer = z.infer<typeof activeOfferSchema>

/**
 * Where a unit would go if the shopper took it. This is the only axis the
 * sibling track segments on, because it is the only one on which its members
 * differ in what happens next.
 */
type Destination = "standard" | "preorder" | "elsewhere"

/**
 * The note says WHERE a unit comes from, never WHEN it lands. Pedie does not
 * know the date until the shipping pipeline exists, and a page that implies it
 * does spends trust it will have to refund. "Ships from abroad" is the whole of
 * what is true today.
 */
const DESTINATIONS: { key: Destination; label: string; note: string }[] = [
  { key: "standard", label: "In stock", note: "ready to ship" },
  { key: "preorder", label: "Preorder", note: "ships from abroad" },
  { key: "elsewhere", label: "Other retailer", note: "sold on their site" },
]

function destinationOf(offer: Offer): Destination {
  if (offer.offer_type === "standard") return "standard"
  if (offer.offer_type === "preorder") return "preorder"
  return "elsewhere"
}

type OfferTrackProps = {
  /**
   * The sibling set: units identical in condition, storage and color, so the
   * ONLY thing separating them is price and what justifies it. The caller
   * narrows this — a set that reached across variants would be doing the
   * variant selector's job, badly and twice.
   */
  siblings: Offer[]
  selectedOffer: Offer | undefined
  onSelectOffer: (offer: Offer) => void
  disabled?: boolean
}

/**
 * The other units of the SAME configuration, when this one is not the only one.
 *
 * A sibling matches on all three of condition, storage and color, so nothing
 * here restates a choice the selector above already offers. What is left is the
 * price and the reason for it: a unit with a screen protector already applied,
 * a better battery, or one that is in stock rather than waiting on an import.
 *
 * SEGMENTED BY DESTINATION, because that last reason changes where the unit
 * checks out. Four of the ten real sibling groups in the catalogue span offer
 * types, so the cheaper twin of an in-stock unit is often a preorder — a
 * different bag, and a deposit rather than a price. Every card names its own
 * destination and says what it costs the shopper in time, and the indicator
 * seams at each boundary, so no position in the track hides it.
 *
 * INLINE, NOT A POPOVER. A set this small is not worth a second surface: the
 * biggest sibling group in the catalogue is four, and none exceeds five. Past
 * five, an inline track would push the buy box off the screen and a popover
 * earns its place — build it when the data gets there, not before.
 *
 * SELECTING, NOT ADDING. Each card is a radio choosing which unit the page is
 * about; the single Add or Remove stays in the buy box. Giving every card its
 * own Add would put an irreversible spend under each thumb position in a
 * scrolling row, and the buy box already speaks per offer type — "Preorder"
 * against a deposit, an outbound link for a retailer that is not us.
 */
export function OfferTrack({
  siblings,
  selectedOffer,
  onSelectOffer,
  disabled = false,
}: OfferTrackProps) {
  const { ordered, seams } = useMemo(() => {
    const groups = DESTINATIONS.map(d => ({
      ...d,
      offers: siblings
        .filter(o => destinationOf(o) === d.key)
        .sort((a, b) => a.price - b.price),
    })).filter(d => d.offers.length > 0)

    // The shopper anchors on the cheapest and asks what the others buy them,
    // so every card answers in those terms rather than in absolute prices.
    // This is arithmetic on the data, not a claim about the goods.
    const floor = Math.min(...siblings.map(o => o.price))

    const flat: Entry[] = []
    const boundaries: number[] = []
    for (const group of groups) {
      if (flat.length > 0) boundaries.push(flat.length)
      for (const offer of group.offers) {
        flat.push({ offer, group, premium: offer.price - floor })
      }
    }
    return { ordered: flat, seams: boundaries }
  }, [siblings])

  const handleValueChange = useCallback(
    (value: unknown) => {
      if (disabled) return
      const picked = ordered.find(o => o.offer.sku === value)
      if (picked) onSelectOffer(picked.offer)
    },
    [ordered, onSelectOffer, disabled],
  )

  // One unit of a configuration is not a choice, so it gets no chrome. The buy
  // box is already showing it.
  if (ordered.length < 2) return null

  return (
    <RadioGroup
      value={selectedOffer?.sku}
      onValueChange={handleValueChange}
      className='gap-0'
    >
      <Carousel
        count={ordered.length}
        label={`${ordered.length.toString()} units of this exact configuration`}
      >
        <TrackBody
          ordered={ordered}
          seams={seams}
          disabled={disabled}
          selectedSku={selectedOffer?.sku}
          onSelectOffer={onSelectOffer}
        />
      </Carousel>
    </RadioGroup>
  )
}

type Entry = {
  offer: Offer
  group: (typeof DESTINATIONS)[number]
  /** Over the cheapest sibling. Zero on the cheapest itself. */
  premium: number
}

/**
 * Inside the provider because the header names whichever group the shopper is
 * currently in, and that needs the live index.
 */
function TrackBody({
  ordered,
  seams,
  disabled,
  selectedSku,
  onSelectOffer,
}: {
  ordered: Entry[]
  seams: number[]
  disabled: boolean
  selectedSku: string | undefined
  onSelectOffer: (offer: Offer) => void
}) {
  const { index, count, goTo } = useCarousel()
  const owned = useBagContentsStore(s => s.offerToItem)

  // Straight off the offer, in the order the selectors above are stacked.
  const anchor = ordered[0]?.offer
  const filter = [
    anchor?.storage,
    anchor?.color,
    anchor?.condition.replaceAll("_", " "),
  ].filter((v): v is string => typeof v === "string" && v.length > 0)

  /**
   * THE VISIBLE UNIT IS THE SELECTED UNIT, in both directions.
   *
   * Paging without selecting leaves the buy box quoting a unit the shopper is no
   * longer looking at — they read "Preorder, deposit" on the card and "Add to
   * bag, KES 84,399" underneath it. On a surface whose whole job is telling them
   * which unit they are buying, that is the one thing it must not do.
   *
   * Both syncs are guarded on the sku, so neither can drive the other in a
   * loop: scrolling to a card already selected changes nothing, and selecting a
   * card already in view scrolls nowhere.
   */
  const selectedIndex = ordered.findIndex(o => o.offer.sku === selectedSku)
  const settled = useRef(false)

  useEffect(() => {
    // A deep link arrives with a sku that may not be the first card, so the
    // track scrolls to it once instead of overriding it with card one.
    if (settled.current || selectedIndex < 0) return
    settled.current = true
    if (selectedIndex !== 0) goTo(selectedIndex)
  }, [selectedIndex, goTo])

  useEffect(() => {
    if (!settled.current || disabled) return
    const visible = ordered[index]
    if (visible && visible.offer.sku !== selectedSku)
      onSelectOffer(visible.offer)
  }, [index, ordered, selectedSku, onSelectOffer, disabled])

  const dotLabel = useCallback(
    (i: number) =>
      `Go to ${ordered[i]?.group.label ?? "unit"} option ${(i + 1).toString()}`,
    [ordered],
  )

  return (
    <fieldset className='flex flex-col gap-3'>
      {/* The filter that produced this set, in its own values. Describing it
          instead — "same condition, size and color" — is the page asserting an
          equivalence it cannot check: a unit may differ by a screen protector
          and still be "the same color". Print what narrowed the list; the
          shopper can read a spec. */}
      <legend className='mb-3 flex flex-wrap items-baseline gap-x-2'>
        <span className='text-sm font-bold uppercase tracking-widest text-foreground'>
          {ordered.length} similar offers
        </span>
        <span className='text-sm font-medium capitalize text-muted-foreground'>
          {filter.join(" · ")}
        </span>
      </legend>

      <CarouselTrack className='gap-2 py-1'>
        {ordered.map(({ offer, group, premium }, i) => (
          <CarouselItem key={offer.sku} peek>
            <OfferCard
              offer={offer}
              group={group}
              premium={premium}
              isOwned={owned[offer.offer_id] !== undefined}
              disabled={disabled}
              position={`${(i + 1).toString()} of ${ordered.length.toString()}`}
            />
          </CarouselItem>
        ))}
      </CarouselTrack>

      <div className='flex items-center gap-2'>
        <CarouselPrev variant='ghost' size='icon-sm' />
        <CarouselIndicator
          count={count}
          activeIndex={index}
          onSelect={goTo}
          label='Units of this configuration'
          seams={seams}
          dotLabel={dotLabel}
          className='flex-1 justify-center'
        />
        <CarouselNext variant='ghost' size='icon-sm' />
      </div>

      <CarouselStatus />
    </fieldset>
  )
}

function OfferCard({
  offer,
  group,
  premium,
  isOwned,
  disabled,
  position,
}: {
  offer: Offer
  group: (typeof DESTINATIONS)[number]
  premium: number
  isOwned: boolean
  disabled: boolean
  position: string
}) {
  const soldOut = group.key === "standard" && offer.inventory_level <= 0
  const image = offer.images[0]

  return (
    <Label
      data-disabled={disabled ? "" : undefined}
      className={cn(
        "group flex h-full cursor-pointer items-center gap-3 rounded-2xl border-2 p-3 transition-all duration-200 ease-out active:scale-[0.98]",
        "border-border bg-card hover:border-foreground/30",
        "has-data-checked:border-primary has-data-checked:bg-primary/5 has-data-checked:shadow-xs",
        "data-disabled:cursor-not-allowed data-disabled:opacity-64",
      )}
    >
      {/* Selection is drawn by `:has()` on the checked radio, so the control
          itself is replaced-hidden rather than rendering an indicator. */}
      <Radio
        value={offer.sku}
        disabled={disabled}
        aria-label={`${formatPrice(offer.price)}, ${group.label}, includes ${offer.includes.join(", ")}, option ${position}`}
        visuallyHidden
      />

      {/* The photo of the configuration, resolved by the DB through
          offer → variant → product → generic, so it is never missing. Today no
          offer carries its own, which means siblings show the same picture —
          it grounds the card as a physical thing rather than telling them
          apart. The moment a unit is photographed it becomes the difference,
          with no change here. */}
      <div className='relative size-14 shrink-0 overflow-hidden rounded-xl bg-muted'>
        {image !== undefined && (
          <Image
            src={image}
            alt=''
            fill
            className='object-cover'
            sizes='56px'
          />
        )}
      </div>

      <div className='flex min-w-0 flex-1 flex-col gap-1'>
        <div className='flex flex-wrap items-baseline gap-x-2'>
          <span className='font-mono text-base font-extrabold text-foreground group-has-data-checked:text-primary'>
            {formatPrice(offer.price)}
          </span>
          {premium > 0 ? (
            <span className='font-mono text-xs font-bold text-muted-foreground'>
              +{formatPrice(premium)}
            </span>
          ) : (
            <span className='text-[11px] font-bold uppercase tracking-wide text-primary'>
              Lowest
            </span>
          )}
        </div>

        {/* The box, verbatim. Printing only the DIFFERENCE meant deciding
            which unit was the baseline and calling the rest "adds" — a story
            about the goods rather than a fact from them. Two full lists side
            by side let the shopper do the comparing, and they can see the
            whole of what they get either way. */}
        {offer.includes.length > 0 && (
          <p className='truncate text-xs font-medium text-foreground'>
            Includes: {offer.includes.join(", ")}
          </p>
        )}

        <StatusPills
          offer={offer}
          group={group}
          isOwned={isOwned}
          soldOut={soldOut}
        />
      </div>
    </Label>
  )
}

/** The card's standing facts, split out to keep `OfferCard` under the branch cap. */
function StatusPills({
  offer,
  group,
  isOwned,
  soldOut,
}: {
  offer: Offer
  group: (typeof DESTINATIONS)[number]
  isOwned: boolean
  soldOut: boolean
}) {
  return (
    <div className='flex flex-wrap items-center gap-1.5'>
      <Badge
        variant='outline'
        size='sm'
        className={cn(
          "rounded-full",
          group.key === "preorder" && "border-primary/40 text-primary",
        )}
      >
        {group.label}
      </Badge>

      {/* Where it comes from. The badge alone leaves a shopper to know what
          "Preorder" means for them; four words say it without promising a date
          Pedie cannot yet know. */}
      <span className='text-[10px] font-medium text-muted-foreground'>
        {group.note}
      </span>

      {offer.deposit != null && offer.deposit > 0 && (
        <span className='font-mono text-[10px] font-semibold text-primary'>
          {formatPrice(offer.deposit)} deposit
        </span>
      )}

      {isOwned && (
        <Badge size='sm' className='rounded-full'>
          In your bag
        </Badge>
      )}

      {soldOut && !isOwned && (
        <Badge variant='outline' size='sm' className='rounded-full'>
          Sold out
        </Badge>
      )}

      {offer.battery_health != null && (
        <span className='text-[10px] font-medium text-muted-foreground'>
          Battery {offer.battery_health}%
        </span>
      )}
    </div>
  )
}
