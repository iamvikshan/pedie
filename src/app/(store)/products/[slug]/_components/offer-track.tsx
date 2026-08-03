"use client"

import { useCallback, useEffect, useMemo, useRef } from "react"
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

const DESTINATIONS: { key: Destination; label: string; note: string }[] = [
  { key: "standard", label: "In stock", note: "ready to ship" },
  { key: "preorder", label: "Preorder", note: "ships once imported" },
  { key: "elsewhere", label: "Other retailer", note: "bought on their site" },
]

function destinationOf(offer: Offer): Destination {
  if (offer.offer_type === "standard") return "standard"
  if (offer.offer_type === "preorder") return "preorder"
  return "elsewhere"
}

type OfferTrackProps = {
  /**
   * The sibling set: units identical in condition, storage and colour, so the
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
 * A sibling matches on all three of condition, storage and colour, so nothing
 * here restates a choice the selector above already offers. What is left is the
 * price and the reason for it: a unit with a screen protector already applied,
 * a better battery, or one that is in stock rather than waiting on an import.
 *
 * SEGMENTED BY DESTINATION, because that last reason changes where the unit
 * checks out. Four of the ten real sibling groups in the catalogue span offer
 * types, so the cheaper twin of an in-stock unit is often a preorder — a
 * different bag, and a deposit rather than a price. The group header names the
 * destination the shopper is currently in, the indicator carries a seam at each
 * boundary, and every card repeats it, so no position in the track hides it.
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

    // What every sibling includes, so a card can show only what makes IT
    // different. These units match on condition, storage and colour, so the
    // extras and the destination are the entire answer to "why does this one
    // cost more" — and that answer is the reason the shopper is here.
    const common = siblings.reduce<Set<string> | null>((acc, o) => {
      const mine = new Set(o.includes)
      if (acc === null) return mine
      return new Set([...acc].filter(x => mine.has(x)))
    }, null)

    const flat: Entry[] = []
    const boundaries: number[] = []
    for (const group of groups) {
      if (flat.length > 0) boundaries.push(flat.length)
      for (const offer of group.offers) {
        flat.push({
          offer,
          group,
          extras: offer.includes.filter(x => !(common?.has(x) ?? false)),
        })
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
  /** In the box here but not in every sibling's — the price difference. */
  extras: string[]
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
  const active = ordered[Math.min(index, ordered.length - 1)]
  const inGroup = ordered.filter(o => o.group.key === active?.group.key).length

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
      <legend className='mb-3 flex flex-wrap items-baseline gap-x-2'>
        <span className='text-sm font-bold uppercase tracking-widest text-foreground'>
          This exact unit
        </span>
        <span className='text-sm font-medium text-muted-foreground'>
          {ordered.length} to choose from
        </span>
      </legend>

      {/* Names the group the shopper is IN, not the whole track. Crossing a
          seam changes this line, which is the warning that the next card
          checks out somewhere else. */}
      <p className='flex flex-wrap items-baseline gap-x-2 text-xs'>
        <span className='font-bold uppercase tracking-wider text-foreground'>
          {active?.group.label}
        </span>
        <span className='font-medium text-muted-foreground'>
          {inGroup} {inGroup === 1 ? "unit" : "units"}, {active?.group.note}
        </span>
      </p>

      <CarouselTrack className='gap-2 py-1'>
        {ordered.map(({ offer, group, extras }, i) => (
          <CarouselItem key={offer.sku} peek>
            <OfferCard
              offer={offer}
              group={group}
              extras={extras}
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
  extras,
  isOwned,
  disabled,
  position,
}: {
  offer: Offer
  group: (typeof DESTINATIONS)[number]
  extras: string[]
  isOwned: boolean
  disabled: boolean
  position: string
}) {
  const soldOut = group.key === "standard" && offer.inventory_level <= 0

  return (
    <Label
      data-disabled={disabled ? "" : undefined}
      className={cn(
        "group flex h-full cursor-pointer flex-col items-start gap-2 rounded-2xl border-2 p-3 transition-all duration-200 ease-out active:scale-[0.98]",
        "border-border bg-muted/30 hover:border-foreground/30 hover:bg-card",
        "has-data-checked:border-primary has-data-checked:bg-primary/5 has-data-checked:shadow-xs",
        "data-disabled:cursor-not-allowed data-disabled:opacity-64",
      )}
    >
      {/* Selection is drawn by `:has()` on the checked radio, so the control
          itself is hidden rather than rendering an indicator of its own. */}
      <Radio
        value={offer.sku}
        disabled={disabled}
        aria-label={`${group.label}, ${formatPrice(offer.price)}, option ${position}`}
        visuallyHidden
      />

      <div className='flex items-baseline gap-2'>
        <span className='font-mono text-sm font-extrabold text-foreground group-has-data-checked:text-primary'>
          {formatPrice(offer.price)}
        </span>
        {offer.deposit != null && offer.deposit > 0 && (
          <span className='font-mono text-[10px] font-semibold text-primary'>
            {formatPrice(offer.deposit)} deposit
          </span>
        )}
      </div>

      {extras.length > 0 && (
        <p className='text-[11px] font-semibold leading-tight text-foreground'>
          Includes {extras.join(" + ")}
        </p>
      )}

      <div className='mt-auto flex flex-wrap items-center gap-1.5'>
        {/* Repeated per card, not only in the header: a shopper arriving on a
            deep link never saw the header change. */}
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
    </Label>
  )
}
