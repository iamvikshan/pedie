import Link from "next/link"
import type { ReactNode } from "react"
import { cn } from "@utils/cn"

export type CardProps = {
  /** Where the card goes when the shopper presses anywhere but an action. */
  href: string
  /** The linked heading. Carries the anchor; the rest of the card follows it. */
  title: ReactNode
  /** Screen-reader name for the link, when `title` alone is not enough. */
  ariaLabel?: string
  /** Square media area. The badge sits over it. */
  media: ReactNode
  badge?: ReactNode
  /** The quiet line above the title — brand, storage, colour. */
  meta?: ReactNode
  /** Anything between the title and the actions: price, availability. */
  children?: ReactNode
  /** Real buttons. Rendered ABOVE the card-wide link, never inside it. */
  actions?: ReactNode
  className?: string
}

/**
 * The card primitive every storefront card is built from.
 *
 * TWO TARGETS, ONE CARD, and that is the whole reason this exists rather than a
 * link wrapper. The card opens a page; the buttons on it do something else
 * entirely — add to a bag, leave for a retailer. A `<button>` inside an `<a>` is
 * invalid HTML and breaks both: the browser may activate either, and assistive
 * technology is told the button is part of a link.
 *
 * So the ANCHOR LIVES ON THE TITLE and grows a stretched pseudo-element to
 * cover the card. The action row is `relative` with a higher stacking order, so
 * it sits above that overlay and receives its own clicks. One large target,
 * valid markup, real buttons.
 *
 * Layout only — no colour, no product vocabulary. What goes in the slots is the
 * caller's business, which is what lets an offer card, a promo card and a
 * collection tile share it.
 */
export function Card({
  href,
  title,
  ariaLabel,
  media,
  badge,
  meta,
  children,
  actions,
  className,
}: CardProps) {
  return (
    <article
      className={cn(
        "group relative isolate flex h-full w-full flex-col overflow-hidden rounded-2xl border border-border bg-card",
        // `isolate` keeps the stretched overlay inside this card: without a
        // stacking context, a sibling card's overlay can cover this one's
        // actions and swallow the press.
        "transition-colors hover:border-border/80",
        className,
      )}
    >
      <div className='relative aspect-square overflow-hidden border-b border-border bg-muted'>
        {media}
        {badge !== undefined && (
          <div className='pointer-events-none absolute left-2 top-2 z-20'>
            {badge}
          </div>
        )}
      </div>

      <div className='flex flex-1 flex-col gap-2 p-3'>
        {meta !== undefined && (
          <p className='truncate text-xs text-muted-foreground'>{meta}</p>
        )}

        <h3 className='line-clamp-2 text-sm font-medium text-foreground'>
          <Link
            href={href}
            aria-label={ariaLabel}
            // The overlay. `z-0` keeps it under the action row below.
            className='after:absolute after:inset-0 after:z-0 after:content-[""] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset'
          >
            {title}
          </Link>
        </h3>

        {children}

        {actions !== undefined && (
          // Above the overlay, so a press here is the button's and not the
          // card's.
          <div className='relative z-10 mt-auto flex items-center gap-1.5 pt-1'>
            {actions}
          </div>
        )}
      </div>
    </article>
  )
}
