"use client"

import { useCallback, useMemo, useState } from "react"
import Image from "next/image"
import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@components/ui/accordion"
import { Badge } from "@components/ui/badge"
import { Button } from "@components/ui/button"
import { Label } from "@components/ui/label"
import { Radio, RadioGroup } from "@components/ui/radio-group"
import { formatPrice } from "@lib/format"
import { balancedPageSizes, pageBounds, pageOfIndex } from "@lib/pagination"
import type { activeOfferSchema } from "@schemas/offers"
import type { z } from "@schemas/supazod"
import { useBagContentsStore } from "@/store/bagContentsStore"
import { cn } from "@utils/cn"

type Offer = z.infer<typeof activeOfferSchema>

/**
 * Where a unit comes from. Rendered, never reasoned about — the same
 * relationship `ConditionBadge` has to `condition`.
 *
 * The note says WHERE, never WHEN. Pedie does not know the arrival date until
 * the shipping pipeline exists, and a page that implies it does spends trust it
 * will have to refund.
 *
 * THIS IS NOT A FILTER. Every offer type reaches the stack, including the ones
 * that cannot be bagged: `affiliate` and `offsite` sell through the retailer's
 * page or a WhatsApp link the DB assembles, and hiding or disabling them would
 * mean an offer Pedie lists can never be reached, so never sold.
 */
const ORIGINS = {
  standard: { label: "In stock", note: "Ready to ship" },
  preorder: { label: "Preorder", note: "Ships from abroad" },
  affiliate: { label: "Other retailer", note: "Sold on their site" },
  offsite: { label: "Order by WhatsApp", note: "Arranged directly" },
} as const

/**
 * Total over `offer_type`, with no fallback ON PURPOSE. A fifth type added to
 * the enum should fail the build here, not quietly render as "In stock" — a
 * default would make the page assert something about goods it does not know.
 */
function originOf(offer: Offer): (typeof ORIGINS)[keyof typeof ORIGINS] {
  return ORIGINS[offer.offer_type]
}

type OfferStackProps = {
  /**
   * Units identical in condition, storage and colour, so the only thing
   * separating them is price and what justifies it. The caller narrows this: a
   * set reaching across colours would be doing the variant selector's job,
   * badly and twice.
   */
  siblings: Offer[]
  selectedOffer: Offer | undefined
  onSelectOffer: (offer: Offer) => void
  disabled?: boolean
}

/**
 * The other units of this exact configuration.
 *
 * THIS SURFACE NEVER TOUCHES THE BAG. Clicking a unit does one thing: it makes
 * that unit the offer the page is about. The PDP is the product DISPLAY page —
 * it tells the tale of one offer, and the always-visible CTA below the buy box
 * is where that offer is bought. Totals live in the bag, which is the cart.
 *
 * An earlier pass made these cards toggle bag membership and it was wrong three
 * ways: it duplicated a CTA the database already dictates per offer, it made
 * the front end decide which offers were actionable, and it put a mutation
 * under every position in a list a shopper is browsing. A bagged unit is now
 * shown with a badge and nothing more; the shopper consults the bag for totals.
 *
 * NO CARD IS EVER DISABLED HERE. `get_pdp_data` already excludes inactive
 * offers and sold-out standard ones, so a card that reaches this component is
 * one the database says exists and is reachable. Re-checking that in the
 * browser is a second lock on a door Postgres already holds, and the version of
 * it that gates on "can this go in a bag" would strand every affiliate and
 * offsite unit — the ones sold through a link rather than the bag.
 *
 * A STACK, NOT A CAROUSEL, at every count. One presentation, always: a shopper
 * who met a swipeable strip a moment ago and a stack now reads the difference
 * as a bug. The stack also shows a REAL offer peeking beneath the top card,
 * which is the entry point — a physical "there is more under here" rather than
 * a line of text asking to be trusted.
 */
export function OfferStack({
  siblings,
  selectedOffer,
  onSelectOffer,
  disabled = false,
}: OfferStackProps) {
  const { ordered, filter } = useMemo(() => {
    // DB ORDER, PRESERVED. The caller sorts by price; re-ranking here — bagged
    // units first, say — would hide the cheapest below the fold and make the
    // list mean something different for each shopper.
    const anchor = siblings[0]
    return {
      ordered: siblings,
      filter: [
        anchor?.storage,
        anchor?.color,
        anchor?.condition.replaceAll("_", " "),
      ].filter((v): v is string => typeof v === "string" && v.length > 0),
    }
  }, [siblings])

  const selectedIndex = Math.max(
    ordered.findIndex(o => o.sku === selectedOffer?.sku),
    0,
  )

  // Opens on the page holding the unit they are already looking at. Page one
  // would make them hunt for what they had.
  const [page, setPage] = useState(() =>
    pageOfIndex(ordered.length, selectedIndex),
  )

  /**
   * AND FOLLOWS THE SELECTION WHEN THE SET CHANGES UNDER IT. Picking a
   * different condition or colour chip replaces `siblings` wholesale; with the
   * list open on page two the new offer is usually index 0, so no row read as
   * chosen while the buy box already showed it. `pageBounds` clamps, so nothing
   * broke — it just quietly disagreed with itself.
   *
   * Adjusted during render rather than in an effect: React re-runs this
   * component before touching the DOM, so there is no frame showing the wrong
   * page, and no second effect to fight the first over who moved last.
   */
  const [lastSku, setLastSku] = useState(selectedOffer?.sku)
  if (selectedOffer?.sku !== lastSku) {
    setLastSku(selectedOffer?.sku)
    setPage(pageOfIndex(ordered.length, selectedIndex))
  }

  // Controlled, because the trigger renders differently open than closed and
  // has to know which it is.
  const [open, setOpen] = useState<string[]>([])
  const isOpen = open.includes("siblings")

  // One unit of a configuration is not a choice, and the buy box is already
  // showing it. No chrome for it.
  const top = ordered[selectedIndex] ?? ordered[0]
  if (ordered.length < 2 || top === undefined) return null

  // The peek is a REAL offer, never a decorative shadow — its price is legible
  // through the gap, so the affordance is the content rather than a hint.
  const beneath = ordered[selectedIndex === 0 ? 1 : 0]

  return (
    <section
      data-slot='offer-stack'
      aria-label={`${ordered.length.toString()} similar offers: ${filter.join(", ")}`}
      className='flex min-w-0 flex-col gap-3'
    >
      <StackHeading count={ordered.length} filter={filter} />

      <Accordion value={open} onValueChange={setOpen} className='min-w-0'>
        <AccordionItem value='siblings' className='border-b-0'>
          {/* The stack IS the trigger, so the entry point is the thing the
              shopper can already see rather than a control beside it.
              Once open it stands down to a single line: the cards are all in
              the list below, and showing the focused one twice made the same
              price appear in two places on one screen. */}
          {/* NAMED, because the closed trigger's content is two whole cards.
              Without this the control announces both card descriptions end to
              end as its own name — every price, badge and battery figure — for
              a button whose entire job is "open this". The rows announce
              themselves individually once it is open. */}
          <AccordionTrigger
            aria-label={
              isOpen
                ? "Show fewer offers"
                : `Show all ${ordered.length.toString()} similar offers`
            }
            className='w-full cursor-pointer py-0 hover:no-underline'
          >
            {isOpen ? (
              <span className='py-2 text-sm font-semibold text-muted-foreground'>
                Showing all {ordered.length}
              </span>
            ) : (
              <span className='flex min-w-0 flex-1 flex-col'>
                <OfferFace offer={top} className='relative z-10' />
                {beneath !== undefined && (
                  <PeekingOffer offer={beneath} rest={ordered.length - 1} />
                )}
              </span>
            )}
          </AccordionTrigger>

          <AccordionPanel className='pt-3'>
            <OfferChoices
              ordered={ordered}
              page={page}
              onPage={setPage}
              selectedSku={selectedOffer?.sku}
              onSelectOffer={onSelectOffer}
              disabled={disabled}
            />
          </AccordionPanel>
        </AccordionItem>
      </Accordion>
    </section>
  )
}

/**
 * The filter that produced this set, in its own values. Describing it —
 * "same condition, size and colour" — is the page asserting an equivalence it
 * cannot check. Print what narrowed the list; the shopper can read a spec.
 */
function StackHeading({ count, filter }: { count: number; filter: string[] }) {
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

/**
 * The card's contents, with no interactive behaviour of its own, so the same
 * markup serves the stack's top card, the peek, and each row in the panel.
 */
function OfferFace({ offer, className }: { offer: Offer; className?: string }) {
  const origin = originOf(offer)
  const image = offer.images[0]
  const inBag = useBagContentsStore(s => s.offerToItem[offer.offer_id] != null)

  return (
    <span
      className={cn(
        "flex items-center gap-3 rounded-2xl border-2 border-border bg-card p-3",
        className,
      )}
    >
      {/* Resolved by the DB through offer → variant → product → generic, so it
          is never empty. Today no offer carries its own, which means siblings
          share a picture: it grounds the card as a physical thing rather than
          telling them apart. The moment a unit is photographed it becomes the
          difference, with no change here. */}
      <span className='relative size-14 shrink-0 overflow-hidden rounded-xl bg-muted'>
        {image !== undefined && (
          <Image
            src={image}
            alt=''
            fill
            className='object-cover'
            sizes='56px'
          />
        )}
      </span>

      <span className='flex min-w-0 flex-1 flex-col gap-1'>
        {/* ALL THE MONEY ON ONE LINE. A deposit down among the badges makes the
            card change subject twice — cost, then origin, then cost again.
            NOTHING HERE COMPARES ITSELF to the other units: a premium against
            the cheapest puts a number on the pain of paying more, when the
            reason is already in the box contents and the origin. */}
        <span className='flex flex-wrap items-baseline gap-x-2'>
          <span className='font-mono text-base font-extrabold text-foreground'>
            {formatPrice(offer.sale_price)}
          </span>
          {offer.deposit != null && offer.deposit > 0 && (
            <span className='font-mono text-xs font-semibold text-primary'>
              {formatPrice(offer.deposit)} deposit
            </span>
          )}
        </span>

        {/* The box, verbatim. Printing only the difference meant picking a
            baseline and calling the rest "adds" — a story about the goods
            rather than a fact from them. */}
        {offer.includes.length > 0 && (
          <span className='truncate text-xs font-medium text-foreground'>
            Includes: {offer.includes.join(", ")}
          </span>
        )}

        <span className='flex flex-wrap items-center gap-1.5'>
          <Badge
            variant='outline'
            size='sm'
            className={cn(
              "rounded-full",
              offer.offer_type === "preorder" &&
                "border-primary/40 text-primary",
            )}
          >
            {origin.label}
          </Badge>
          <Badge variant='outline' size='sm' className='rounded-full'>
            {origin.note}
          </Badge>
          {/* DISPLAY ONLY. It reports what the bag holds; it is not a control,
              and nothing on this surface changes it. */}
          {inBag && (
            <Badge size='sm' className='rounded-full'>
              In your bag
            </Badge>
          )}
          {offer.battery_health != null && (
            <span className='text-[10px] font-medium text-muted-foreground'>
              Battery {offer.battery_health}%
            </span>
          )}
        </span>
      </span>
    </span>
  )
}

/**
 * THE ENTRY POINT. A real offer tucked under the top card, clipped so its price
 * line shows through the gap — the shopper sees an actual second unit rather
 * than a decorative shadow, and the depth says "more under here" without a
 * sentence asking to be believed.
 */
function PeekingOffer({ offer, rest }: { offer: Offer; rest: number }) {
  return (
    <span className='relative z-0 -mt-4 mx-3 flex flex-col'>
      <span className='h-14 overflow-hidden rounded-2xl border-2 border-border bg-card opacity-72'>
        <OfferFace offer={offer} className='border-0 pt-5' />
      </span>
      <span className='mt-1.5 flex items-center justify-center gap-1 text-xs font-semibold text-muted-foreground'>
        {rest} more
      </span>
    </span>
  )
}

/**
 * SINGLE SELECT, because only one offer can be displayed at a time — the rows
 * answer "which unit is this page about", and that is a radio question.
 *
 * `Label` wrapping a `visuallyHidden` `Radio`, which is the house pattern the
 * colour swatches and condition chips already use: the primitive supplies the
 * roles, the keyboard behaviour and the checked state, and `:has()` draws it.
 * `visuallyHidden` REPLACES the control's geometry rather than layering
 * `sr-only` over it, which is what `pedie/no-sr-only-control` exists to enforce.
 */
function OfferChoices({
  ordered,
  page,
  onPage,
  selectedSku,
  onSelectOffer,
  disabled,
}: {
  ordered: Offer[]
  page: number
  onPage: (page: number) => void
  selectedSku: string | undefined
  onSelectOffer: (offer: Offer) => void
  disabled: boolean
}) {
  const sizes = balancedPageSizes(ordered.length)
  const { start, end } = pageBounds(ordered.length, page)
  const visible = ordered.slice(start, end)

  const handleValueChange = useCallback(
    (value: unknown) => {
      if (typeof value !== "string") return
      const picked = ordered.find(o => o.sku === value)
      if (picked) onSelectOffer(picked)
    },
    [ordered, onSelectOffer],
  )

  return (
    <div className='flex min-w-0 flex-col gap-2'>
      <RadioGroup
        value={selectedSku ?? null}
        onValueChange={handleValueChange}
        aria-label='Which unit to show'
        className='flex min-w-0 flex-col gap-2'
      >
        {visible.map((offer, i) => (
          <OfferChoice
            key={offer.sku}
            offer={offer}
            position={`${(start + i + 1).toString()} of ${ordered.length.toString()}`}
            disabled={disabled}
          />
        ))}
      </RadioGroup>

      {sizes.length > 1 && (
        <StackPages count={sizes.length} page={page} onPage={onPage} />
      )}
    </div>
  )
}

function OfferChoice({
  offer,
  position,
  disabled,
}: {
  offer: Offer
  position: string
  disabled: boolean
}) {
  return (
    <Label
      data-disabled={disabled ? "" : undefined}
      className={cn(
        "group min-w-0 cursor-pointer rounded-2xl transition-all duration-200 ease-out active:scale-[0.99]",
        "data-disabled:cursor-not-allowed data-disabled:opacity-64",
      )}
    >
      {/* Carries the whole announcement, because a replaced-hidden control is
          read through its label and nothing else. */}
      <Radio
        value={offer.sku}
        disabled={disabled}
        aria-label={announce(offer, position)}
        visuallyHidden
      />
      {/* CHECKED means "this is the offer the page is describing". It is the
          only state this surface has, so it takes the whole visual budget. */}
      <OfferFace
        offer={offer}
        className='w-full group-has-data-checked:border-primary group-has-data-checked:bg-primary/5 group-has-data-checked:shadow-xs'
      />
    </Label>
  )
}

/**
 * The pages, sized by `balancedPageSizes` so a set of seven reads 4 + 3 rather
 * than 5 + 2 and the second page is not a stub.
 *
 * There is no page-size control on purpose. Every shopper gets the same shape,
 * and one fewer thing can be set to something that looks broken.
 */
function StackPages({
  count,
  page,
  onPage,
}: {
  count: number
  page: number
  onPage: (page: number) => void
}) {
  return (
    <div className='flex items-center justify-center gap-1 pt-1'>
      {Array.from({ length: count }, (_, i) => (
        <PageButton key={i} index={i} active={i === page} onPage={onPage} />
      ))}
    </div>
  )
}

function PageButton({
  index,
  active,
  onPage,
}: {
  index: number
  active: boolean
  onPage: (page: number) => void
}) {
  const handleClick = useCallback(() => {
    onPage(index)
  }, [onPage, index])

  return (
    <Button
      type='button'
      variant={active ? "outline" : "ghost"}
      size='icon-sm'
      aria-current={active ? "page" : undefined}
      aria-label={`Page ${(index + 1).toString()}`}
      onClick={handleClick}
      className='rounded-full text-xs font-semibold'
    >
      {index + 1}
    </Button>
  )
}

/**
 * A row is announced through its label alone, so the label carries what the
 * card shows: what it costs, what is owed now, where it comes from, and what is
 * in the box. Each fragment drops out when absent rather than reading
 * "includes , option 2".
 */
export function announce(offer: Offer, position: string): string {
  const origin = originOf(offer)
  return [
    formatPrice(offer.sale_price),
    offer.deposit != null && offer.deposit > 0
      ? `${formatPrice(offer.deposit)} deposit`
      : null,
    `${origin.label}, ${origin.note}`,
    offer.includes.length > 0 ? `includes ${offer.includes.join(", ")}` : null,
    offer.battery_health != null ? `battery ${offer.battery_health}%` : null,
    `option ${position}`,
  ]
    .filter(Boolean)
    .join(", ")
}
