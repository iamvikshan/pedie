"use client"

import Image from "next/image"
import { useCallback, useState } from "react"
import {
  IconClock,
  IconExternalLink,
  IconHeart,
  IconShoppingBag,
  IconBrandWhatsapp,
} from "@tabler/icons-react"
import { Button } from "@components/ui/button"
import { Card } from "@components/particles/card"
import { addOrderItem } from "@lib/actions/orders"
import { formatPrice } from "@lib/format"
import type { PublicVwOfferCardsRow } from "@schemas/supazod"
import { cn } from "@utils/cn"

export type OfferCardProps = {
  offer: PublicVwOfferCardsRow
  priority?: boolean
}

/**
 * ONE CARD, ONE OFFER.
 *
 * The grid is keyed `(product_id, offer_type)`, so `iPhone 15 Pro` appears once
 * per type at its own price. Nothing on the card repeats the type as a label —
 * the action does that, in colour, icon and words. A badge saying "preorder"
 * next to a button saying "Preorder" is chrome.
 */
export function OfferCard({ offer, priority }: OfferCardProps) {
  const name = offer.product_name ?? ""
  const href = `/products/${offer.product_slug}`

  const meta = [offer.brand_name, offer.storage, offer.color]
    .filter(Boolean)
    .join(" · ")

  const availability = availabilityOf(offer)

  return (
    <Card
      href={href}
      ariaLabel={`View ${name}`}
      title={name}
      meta={meta}
      badge={<OfferBadge offer={offer} />}
      actions={
        <>
          <OfferAction offer={offer} />
          <WishlistButton name={name} />
        </>
      }
      media={
        offer.image_url === null ? null : (
          <Image
            src={offer.image_url}
            alt={offer.color === null ? name : `${name} in ${offer.color}`}
            fill
            sizes='(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw'
            className='object-cover'
            {...(priority === undefined ? {} : { priority })}
          />
        )
      }
    >
      <PriceRow offer={offer} />
      {availability !== null && (
        <p className='text-xs text-muted-foreground'>{availability}</p>
      )}
    </Card>
  )
}

/**
 * Exactly ONE badge, and the precedence is a rule rather than a preference:
 * a collection badge if the offer earned one, otherwise its condition grade.
 *
 * The database composed the label — including the discount percentage on a sale
 * — and the client reads only `badge_kind`, a closed enum, to pick the tint. So
 * a new collection is a row in the database, not a deploy here.
 */
function OfferBadge({ offer }: { offer: PublicVwOfferCardsRow }) {
  if (offer.badge_label !== null && offer.badge_kind !== null) {
    // Glassmorphic: these sit over photography, where a solid pill reads as a
    // sticker someone stuck on the picture.
    const tint = {
      hot: "bg-destructive/80 text-destructive-foreground",
      new: "bg-primary/80 text-primary-foreground",
      sale: "bg-destructive/80 text-destructive-foreground",
    }[offer.badge_kind]

    return (
      <span
        className={cn(
          "rounded-full px-2 py-0.5 text-[11px] font-medium backdrop-blur-md",
          tint,
        )}
      >
        {offer.badge_label}
      </span>
    )
  }

  if (offer.condition_grade === null) return null

  // The fallback is a plain, quiet chip — it states a fact rather than
  // advertising one.
  return (
    <span className='rounded-full bg-background/80 px-2 py-0.5 text-[11px] text-muted-foreground backdrop-blur-md'>
      {offer.condition_grade}
    </span>
  )
}

/**
 * The price, and the strike only when there is genuinely something struck.
 *
 * `discount_pct` is the guard: the database emits it as null unless the list
 * price is above the selling price, so no comparison happens here. When demand
 * pushes the selling price ABOVE list, both simply do not render.
 */
function PriceRow({ offer }: { offer: PublicVwOfferCardsRow }) {
  return (
    <div className='flex flex-wrap items-baseline gap-1.5'>
      <span className='font-mono text-sm font-semibold text-foreground'>
        {offer.sale_price === null ? "" : formatPrice(offer.sale_price)}
      </span>
      {offer.discount_pct !== null && offer.list_price !== null && (
        <>
          <span className='font-mono text-xs text-muted-foreground line-through'>
            {formatPrice(offer.list_price)}
          </span>
          <span className='text-xs font-medium text-destructive'>
            -{offer.discount_pct}%
          </span>
        </>
      )}
    </div>
  )
}

/**
 * Availability, and ONLY where it adds something the action does not already
 * say.
 *
 * Stock is meaningful for a standard offer: "3 in stock" is a fact the button
 * cannot carry. For the other three it is repetition — a line reading "order on
 * WhatsApp" above a button reading "Order on WhatsApp" is the same chrome as a
 * badge repeating its own CTA. Nothing is not a gap here; the action row is
 * `mt-auto`, so the card's foot stays aligned either way.
 */
function availabilityOf(offer: PublicVwOfferCardsRow): string | null {
  if (offer.offer_type !== "standard") return null
  return offer.quantity === null || offer.quantity <= 0
    ? "sold out"
    : `${offer.quantity} in stock`
}

/**
 * The action, and the only thing on the card that distinguishes one offer type
 * from another.
 *
 * Only the in-stock action wears the full brand fill, because it is the only one
 * that transacts on Pedie. Preorder is the same family at lower commitment. The
 * two off-platform actions are neutral: they LEAVE, so they should not wear the
 * strongest signal on the page — and deliberately not WhatsApp brand green,
 * which collides with our primary.
 */
function OfferAction({ offer }: { offer: PublicVwOfferCardsRow }) {
  const [pending, setPending] = useState(false)
  const [added, setAdded] = useState(false)

  // Stable across renders so the button never receives a fresh function, which
  // would defeat memoisation on every card in the grid at once.
  const handleAdd = useCallback(() => {
    const offerId = offer.offer_id
    if (offerId === null) return
    setPending(true)
    void addOrderItem(offerId, 1)
      .then(result => {
        if (result.success) setAdded(true)
        else
          console.error({ fn: "OfferCard.add", offerId, error: result.error })
        return result
      })
      .finally(() => {
        setPending(false)
      })
  }, [offer.offer_id])

  switch (offer.offer_type) {
    case "standard":
      return (
        <Button
          size='sm'
          className='flex-1 gap-1.5'
          loading={pending}
          disabled={added || offer.quantity === 0}
          onClick={handleAdd}
        >
          <IconShoppingBag className='size-4' aria-hidden='true' />
          {added ? "In your bag" : "Add to Bag"}
        </Button>
      )

    case "preorder":
      return (
        <Button
          size='sm'
          variant='outline'
          // Same hue as the primary action, lower commitment. The design system
          // has no `accent` variant yet, so the tint is applied here.
          className='flex-1 gap-1.5 border-primary/40 text-primary hover:bg-primary/10'
          loading={pending}
          disabled={added}
          onClick={handleAdd}
        >
          <IconClock className='size-4' aria-hidden='true' />
          {added ? "Preordered" : "Preorder"}
        </Button>
      )

    case "affiliate":
      return (
        <Button
          size='sm'
          variant='secondary'
          className='flex-1 gap-1.5'
          disabled={offer.source_url === null}
          render={
            offer.source_url === null ? undefined : (
              <a
                href={offer.source_url}
                target='_blank'
                rel='noopener noreferrer'
              />
            )
          }
        >
          <IconExternalLink className='size-4' aria-hidden='true' />
          {offer.source === null ? "View listing" : `Get it on ${offer.source}`}
        </Button>
      )

    case "offsite":
      // The deep link is assembled by the database from the product, variant and
      // sku, and the card view does not carry it. Routing to the product page —
      // which does — beats fabricating a wa.me URL here, where a wrong one would
      // open a chat about the wrong unit.
      return (
        <Button
          size='sm'
          variant='secondary'
          className='flex-1 gap-1.5'
          render={<a href={`/products/${offer.product_slug}`} />}
        >
          <IconBrandWhatsapp className='size-4' aria-hidden='true' />
          Order on WhatsApp
        </Button>
      )

    default:
      return null
  }
}

/**
 * Rendered but inert, and deliberately so: the heart has no wishlist behind it
 * yet. Shipping it disabled keeps the action row's geometry honest, so adding
 * the behaviour later does not move every card on the page.
 */
function WishlistButton({ name }: { name: string }) {
  return (
    <Button
      size='icon'
      variant='ghost'
      disabled
      className='shrink-0 opacity-40'
      aria-label={`Add ${name} to wishlist`}
      title='Wishlist coming soon'
    >
      <IconHeart className='size-4' aria-hidden='true' />
    </Button>
  )
}
