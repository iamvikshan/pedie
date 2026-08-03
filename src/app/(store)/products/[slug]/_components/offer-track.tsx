"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Image from "next/image"
import { IconChevronDown, IconChevronUp } from "@tabler/icons-react"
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
import { Button } from "@components/ui/button"
import { Checkbox } from "@components/ui/checkbox"
import { Label } from "@components/ui/label"
import { formatPrice } from "@lib/format"
import type { activeOfferSchema } from "@schemas/offers"
import type { z } from "@schemas/supazod"
import { useBagToggle } from "@/hooks/useBagToggle"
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
  { key: "standard", label: "In stock", note: "Ready to ship" },
  { key: "preorder", label: "Preorder", note: "Ships from abroad" },
  { key: "elsewhere", label: "Other retailer", note: "Sold on their site" },
]

function destinationOf(offer: Offer): Destination {
  if (offer.offer_type === "standard") return "standard"
  if (offer.offer_type === "preorder") return "preorder"
  return "elsewhere"
}

/** Past this, a strip is a chore and the list opens in place instead. */
const STRIP_LIMIT = 5

type OfferTrackProps = {
  /**
   * The sibling set: units identical in condition, storage and color, so the
   * ONLY thing separating them is price and what justifies it. The caller
   * narrows this — a set that reached across variants would be doing the
   * variant selector's job, badly and twice.
   */
  siblings: Offer[]
  /** Only ever reaches a toast. */
  productName: string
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
 * destination and says where it comes from, and the indicator seams at each
 * boundary, so no position in the track hides it.
 *
 * A CLICK DOES TWO THINGS, because they are the same thing. Clicking a card
 * toggles that unit's place in the bag AND makes it the offer this page is
 * about — you can only bag what you are looking at, so focus follows the
 * choice rather than competing with it. That is why these are CHECKBOXES and
 * not radios: a shopper wanting two units should not have to open the bag
 * between them, and a bag that silently kept only the last one would be lying.
 *
 * The reversibility is what makes per-card mutation safe here. The earlier
 * objection — never put a spend under every thumb position in a scrolling row —
 * was about an IRREVERSIBLE one. A checkbox undoes itself with the same tap, in
 * the same place, and its state is on screen the whole time.
 *
 * PAGING NEVER MUTATES. Swiping or stepping moves focus only. Were focus alone
 * enough to toggle, a shopper browsing seven units would buy seven.
 *
 * EXPANDS IN PLACE, NEVER INTO A POPOVER. Past five units the strip costs a tap
 * per unit — measured at seven: six pages to cross, one card visible — so the
 * list opens where it stands. A popover or a second drawer would cost the thing
 * that converts, which is not leaving the page you were reading.
 */
export function OfferTrack({
  siblings,
  productName,
  selectedOffer,
  onSelectOffer,
  disabled = false,
}: OfferTrackProps) {
  const { ordered, seams, filter } = useMemo(() => {
    const groups = DESTINATIONS.map(d => ({
      ...d,
      offers: siblings
        .filter(o => destinationOf(o) === d.key)
        .sort((a, b) => a.price - b.price),
    })).filter(d => d.offers.length > 0)

    const flat: Entry[] = []
    const boundaries: number[] = []
    for (const group of groups) {
      if (flat.length > 0) boundaries.push(flat.length)
      for (const offer of group.offers) flat.push({ offer, group })
    }

    // The values that narrowed the set, off the offer itself. Used for the
    // visible line AND the group's accessible name, so a screen reader hears
    // the same thing the eye reads instead of having to go looking for it.
    const anchor = flat[0]?.offer
    const filterValues = [
      anchor?.storage,
      anchor?.color,
      anchor?.condition.replaceAll("_", " "),
    ].filter((v): v is string => typeof v === "string" && v.length > 0)

    return { ordered: flat, seams: boundaries, filter: filterValues }
  }, [siblings])

  const [expanded, setExpanded] = useState(false)
  const toggleExpanded = useCallback(() => {
    setExpanded(e => !e)
  }, [])

  // One unit of a configuration is not a choice, so it gets no chrome. The buy
  // box is already showing it.
  if (ordered.length < 2) return null

  const groupLabel = `${ordered.length.toString()} similar offers: ${filter.join(", ")}`
  const overLimit = ordered.length > STRIP_LIMIT

  return (
    // `data-slot` is the house handle, and here it earns its keep twice: the
    // hero carousel sits on the same page, so anything scoped by shape alone
    // measures the wrong element.
    <div
      data-slot='offer-track'
      className='flex min-w-0 flex-col gap-3'
      aria-label={groupLabel}
    >
      <OfferTrackHeading count={ordered.length} filter={filter} />

      {expanded ? (
        // The same cards, stacked, where the strip stood. No new surface: a
        // popover or a second drawer would take the shopper off the page they
        // were reading, which is the only thing here that converts.
        <ul className='flex min-w-0 flex-col gap-2'>
          {ordered.map(({ offer, group }, i) => (
            <li key={offer.sku} className='min-w-0'>
              <OfferCard
                offer={offer}
                group={group}
                productName={productName}
                disabled={disabled}
                position={`${(i + 1).toString()} of ${ordered.length.toString()}`}
                onFocusOffer={onSelectOffer}
                isFocused={offer.sku === selectedOffer?.sku}
              />
            </li>
          ))}
        </ul>
      ) : (
        <Carousel
          count={ordered.length}
          label={`${ordered.length.toString()} similar offers`}
        >
          <TrackBody
            ordered={ordered}
            seams={seams}
            productName={productName}
            disabled={disabled}
            selectedSku={selectedOffer?.sku}
            onSelectOffer={onSelectOffer}
          />
        </Carousel>
      )}

      {overLimit && (
        <Button
          type='button'
          variant='ghost'
          size='sm'
          onClick={toggleExpanded}
          aria-expanded={expanded}
          className='w-fit gap-1 px-2 text-xs font-semibold'
        >
          {/* SAYS WHAT IT DOES, and no more. "Side by side" described a layout
              this does not have — the list stacks — which is the page narrating
              itself again, in the one place a shopper is deciding whether the
              tap is worth it. */}
          {expanded ? (
            <>
              <IconChevronUp className='size-4' aria-hidden='true' />
              Show fewer
            </>
          ) : (
            <>
              <IconChevronDown className='size-4' aria-hidden='true' />
              See all {ordered.length}
            </>
          )}
        </Button>
      )}
    </div>
  )
}

/**
 * The filter that produced this set, in its own values. Describing it instead —
 * "same condition, size and color" — is the page asserting an equivalence it
 * cannot check: a unit may differ by a screen protector and still be "the same
 * color". Print what narrowed the list; the shopper can read a spec.
 */
function OfferTrackHeading({
  count,
  filter,
}: {
  count: number
  filter: string[]
}) {
  return (
    <p className='flex flex-wrap items-baseline gap-x-2'>
      <span className='text-sm font-bold uppercase tracking-widest text-foreground'>
        {count} similar offers
      </span>
      <span className='text-sm font-medium capitalize text-muted-foreground'>
        {filter.join(" · ")}
      </span>
    </p>
  )
}

type Entry = {
  offer: Offer
  group: (typeof DESTINATIONS)[number]
}

/**
 * Inside the provider because the header names whichever group the shopper is
 * currently in, and that needs the live index.
 */
function TrackBody({
  ordered,
  seams,
  productName,
  disabled,
  selectedSku,
  onSelectOffer,
}: {
  ordered: Entry[]
  seams: number[]
  productName: string
  disabled: boolean
  selectedSku: string | undefined
  onSelectOffer: (offer: Offer) => void
}) {
  const { index, count, goTo } = useCarousel()

  /**
   * THE VISIBLE UNIT IS THE SELECTED UNIT, and each effect answers to ONE cause.
   *
   * Paging without selecting leaves the buy box quoting a unit the shopper has
   * scrolled past. Selecting without paging leaves the card they picked off
   * screen. Both syncs are needed — but a sync keyed on "these two disagree"
   * cannot tell which of them just moved, and picks a winner arbitrarily. That
   * shipped: clicking a card fired `onSelectOffer` twice, once with the click
   * and once with the still-current index, and the selection snapped back.
   *
   * So each effect fires on its own trigger. The scroll one reacts to the INDEX
   * changing, which only a swipe or a step control does. The selection one
   * reacts to the SELECTION changing, from a card click here or a condition
   * chip outside. Neither runs on the other's cause, so neither can undo it,
   * and both settle after one pass because the second finds them agreeing.
   */
  const selectedIndex = ordered.findIndex(o => o.offer.sku === selectedSku)
  const lastIndex = useRef(index)

  useEffect(() => {
    // The track moved. Whatever it landed on is now what the page is about.
    if (lastIndex.current === index) return
    lastIndex.current = index
    if (disabled) return
    const visible = ordered[index]
    if (visible && visible.offer.sku !== selectedSku) {
      onSelectOffer(visible.offer)
    }
  }, [index, ordered, selectedSku, onSelectOffer, disabled])

  useEffect(() => {
    // The selection moved — a click on a peeking card, a condition chip, or a
    // deep link on first paint. Bring it into view wherever it came from.
    if (selectedIndex < 0 || selectedIndex === index) return
    goTo(selectedIndex)
    // INTENTIONAL: `index` is read here but deliberately not a dependency. This
    // effect reacts to the SELECTION moving; waking it on the scroll it just
    // started would put it back in the fight with the effect above, which is
    // the loop the stateful harness test catches.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedIndex, goTo])

  const dotLabel = useCallback(
    (i: number) =>
      `Go to ${ordered[i]?.group.label ?? "unit"} option ${(i + 1).toString()}`,
    [ordered],
  )

  // `min-w-0` is load-bearing. A `fieldset` here carried
  // `min-inline-size: min-content` from the UA sheet and would not shrink below
  // its widest content, so the scroller was never clipped: it grew to 668px in
  // a 479px column and the last card left the page. A div still needs telling
  // it may shrink, because the flex default is `min-width: auto`.
  return (
    <div className='flex min-w-0 flex-col gap-3'>
      <CarouselTrack className='gap-2 py-1'>
        {ordered.map(({ offer, group }, i) => (
          <CarouselItem key={offer.sku} peek>
            <OfferCard
              offer={offer}
              group={group}
              productName={productName}
              disabled={disabled}
              position={`${(i + 1).toString()} of ${ordered.length.toString()}`}
              onFocusOffer={onSelectOffer}
              isFocused={offer.sku === selectedSku}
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
    </div>
  )
}

/**
 * NO COMPARISON AGAINST THE OTHER CARDS. An earlier pass showed `+KES 4,900`
 * against the cheapest sibling, and it was wrong twice. It puts a number on the
 * pain of paying more, when what a shopper needs is the REASON — and the reason
 * is right there in the box contents and the origin. And it is the page doing
 * arithmetic the database never asked for, which is the same overreach as
 * writing descriptions: today a premium, tomorrow "best value".
 *
 * The absolute price and the facts beside it are enough. The shopper compares.
 */
function OfferCard({
  offer,
  group,
  productName,
  disabled,
  position,
  onFocusOffer,
  isFocused,
}: {
  offer: Offer
  group: (typeof DESTINATIONS)[number]
  productName: string
  disabled: boolean
  position: string
  onFocusOffer: (offer: Offer) => void
  isFocused: boolean
}) {
  const soldOut = group.key === "standard" && offer.inventory_level <= 0
  const image = offer.images[0]
  const { inBag, toggle, isPending } = useBagToggle(offer.offer_id, productName)

  // A sold-out unit cannot be taken, but one already in the bag must always be
  // releasable — otherwise a shopper is stuck holding it.
  const locked = disabled || isPending || (soldOut && !inBag)

  /**
   * ONE HANDLER, because it is one intent. The click puts this unit in the bag
   * or takes it out, and makes it the offer the page is about, since a shopper
   * can only bag what they are looking at. Focus moves either way — including on
   * a removal, so the page keeps describing the thing they just acted on.
   */
  const handleChange = useCallback(() => {
    if (locked) return
    onFocusOffer(offer)
    toggle()
  }, [locked, onFocusOffer, offer, toggle])

  const announced = announce({ offer, group, soldOut, position })

  return (
    <Label
      data-disabled={locked ? "" : undefined}
      data-focused={isFocused ? "" : undefined}
      className={cn(
        "group flex h-full cursor-pointer items-center gap-3 rounded-2xl border-2 p-3 transition-all duration-200 ease-out active:scale-[0.98]",
        "border-border bg-card hover:border-foreground/30",
        // CHECKED means IN THE BAG. Focus — the unit the page is describing —
        // is a ring, so the two states read as different things rather than
        // competing for the same border.
        "has-data-checked:border-primary has-data-checked:bg-primary/5 has-data-checked:shadow-xs",
        "data-focused:ring-2 data-focused:ring-ring data-focused:ring-offset-2 data-focused:ring-offset-background",
        "data-disabled:cursor-not-allowed data-disabled:opacity-64",
      )}
    >
      {/* Checked state is drawn by `:has()` on the wrapping Label, so the box
          itself is replaced-hidden rather than rendering an indicator. */}
      <Checkbox
        checked={inBag}
        onCheckedChange={handleChange}
        disabled={locked}
        aria-label={announced}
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
        {/* MONEY, ALL OF IT, ON ONE LINE. A deposit down among the badges is a
            mono price wedged between two pills, and it makes the card change
            subject twice — cost, then origin, then cost again. Both numbers
            belong to the same question, and together they fill a line that
            otherwise carries a price and a lot of air. */}
        <div className='flex flex-wrap items-baseline gap-x-2'>
          <span className='font-mono text-base font-extrabold text-foreground group-has-data-checked:text-primary'>
            {formatPrice(offer.price)}
          </span>
          {offer.deposit != null && offer.deposit > 0 && (
            <span className='font-mono text-xs font-semibold text-primary'>
              {formatPrice(offer.deposit)} deposit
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
          isOwned={inBag}
          soldOut={soldOut}
        />
      </div>
    </Label>
  )
}

/**
 * WHAT THE HIDDEN CHECKBOX SAYS, and the only thing it says — the visible card
 * is decoration to a screen reader, so this carries everything a sighted shopper
 * gets: what it costs, what is owed now, where it comes from, what is in the
 * box. Each fragment drops out entirely when absent, rather than announcing
 * "includes , option 2".
 *
 * Pure, and separate from the card, so the announcement can be asserted without
 * a render and so the card stays under the branch cap.
 */
export function announce({
  offer,
  group,
  soldOut,
  position,
}: {
  offer: Offer
  group: (typeof DESTINATIONS)[number]
  soldOut: boolean
  position: string
}): string {
  return [
    formatPrice(offer.price),
    offer.deposit != null && offer.deposit > 0
      ? `${formatPrice(offer.deposit)} deposit`
      : null,
    `${group.label}, ${group.note}`,
    offer.includes.length > 0 ? `includes ${offer.includes.join(", ")}` : null,
    offer.battery_health != null ? `battery ${offer.battery_health}%` : null,
    soldOut ? "sold out" : null,
    `option ${position}`,
  ]
    .filter(Boolean)
    .join(", ")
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
      {/* BOTH OF THESE ARE BADGES, and both are `offer_type` rendered rather
          than reasoned about — the same relationship `ConditionBadge` has to
          `condition`. The origin gets a badge and not loose grey text because
          it is the entire explanation of why a preorder is a preorder, and
          grey text between two pills reads as an aside. A badge gives it the
          standing of the label it explains. */}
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

      <Badge variant='outline' size='sm' className='rounded-full'>
        {group.note}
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
  )
}
