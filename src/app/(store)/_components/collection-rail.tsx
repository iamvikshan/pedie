import Link from "next/link"
import { IconArrowRight } from "@tabler/icons-react"
import { CountdownTimer } from "@/app/(store)/_components/countdown-timer"
import { LayoutScroller } from "@/app/(store)/_components/layout-scroller"
import { OfferCard } from "@/app/(store)/_components/offer-card"
import {
  PromoCard,
  type PromoPayload,
} from "@/app/(store)/_components/promo-card"
import { Badge } from "@components/ui/badge"
import { Button } from "@components/ui/button"
import type { PublicVwOfferCardsRow } from "@schemas/supazod"

export type CollectionRailProps = {
  priority?: boolean
  slug: string
  title: string
  subtitle?: string | null
  offers: Omit<PublicVwOfferCardsRow, "is_representative">[]
  /** How many the rail shows, and how many exist. Formatted here, not in SQL. */
  shownCount: number
  totalCount: number
  /** Absolute end of the collection's window. Present only while it is live. */
  endsAt?: string | null
  badgeKind?: PublicVwOfferCardsRow["badge_kind"]
  badgeText?: string | null
  promoKind?: string | null
  promo?: PromoPayload | null
}

/**
 * ONE SHELL, EVERY COLLECTION.
 *
 * The two mocked variants — a curated rail leading with a promo card, and a
 * timed rail carrying a countdown — are not two components. They are this one
 * under different props, which is what makes adding a collection a ROW in the
 * database rather than a release here.
 *
 * Every prop below is a column of `vw_homepage_collections`. Nothing about a
 * particular collection is known to this file.
 */
export function CollectionRail({
  slug,
  priority = false,
  title,
  subtitle,
  offers,
  shownCount,
  totalCount,
  endsAt,
  badgeKind,
  badgeText,
  promoKind,
  promo,
}: CollectionRailProps) {
  if (offers.length === 0 && promo == null) return null

  const href = `/shop/collection/${slug}`

  return (
    <section
      aria-labelledby={`${slug}-title`}
      className='flex w-full pedie-container flex-col gap-4'
    >
      <header className='flex flex-wrap items-end justify-between gap-3'>
        <div className='flex flex-col gap-1'>
          <div className='flex flex-wrap items-center gap-2'>
            <h2
              id={`${slug}-title`}
              className='text-xl font-semibold tracking-tight text-foreground'
            >
              {title}
            </h2>
            {badgeKind != null && badgeText != null && badgeText !== "" && (
              <Badge
                size='sm'
                variant={badgeKind === "new" ? "default" : "destructive"}
              >
                {badgeText}
              </Badge>
            )}
            {/*
              THE COUNTER IS ASSEMBLED HERE, from two numbers. The view emits
              `shown_count` and `total_count` rather than a sentence, because a
              sentence is grammar — and grammar does not survive translation or
              a change of mind about wording.
            */}
            {totalCount > shownCount && (
              <span className='text-xs text-muted-foreground'>
                {shownCount} of {totalCount}
              </span>
            )}
          </div>
          {subtitle != null && subtitle !== "" && (
            <p className='max-w-2xl text-sm text-muted-foreground'>
              {subtitle}
            </p>
          )}
        </div>

        <div className='flex items-center gap-3'>
          {/*
            Rendered only while there is a real deadline. `ends_at` is the single
            source: the view derives `has_timer` from it rather than storing a
            boolean that could claim a countdown with no date behind it.
          */}
          {endsAt != null && endsAt !== "" && (
            <CountdownTimer endsAt={endsAt} />
          )}
          <Button
            render={<Link href={href} />}
            variant='ghost'
            size='sm'
            className='group gap-1'
          >
            See all
            <IconArrowRight
              className='size-4 transition-transform group-hover:translate-x-0.5'
              aria-hidden='true'
            />
          </Button>
        </div>
      </header>

      <LayoutScroller>
        {/*
          The promo takes the FIRST slot when the collection carries one, so a
          merchandising message costs a cell rather than a band above the rail.
        */}
        {promo != null && (
          <div className='flex w-[240px] shrink-0 snap-start md:w-[280px]'>
            <PromoCard promo={promo} kind={promoKind ?? null} />
          </div>
        )}
        {offers.map((offer, index) => (
          <div
            key={offer.offer_id}
            className='flex w-[240px] shrink-0 snap-start md:w-[280px]'
          >
            <OfferCard offer={offer} priority={priority && index < 4} />
          </div>
        ))}
      </LayoutScroller>
    </section>
  )
}
