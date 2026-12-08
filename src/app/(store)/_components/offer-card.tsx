"use client"

import Image from "next/image"
import { useRouter } from "next/navigation"
import { useCallback, useState } from "react"
import {
  IconClock,
  IconExternalLink,
  IconShoppingBag,
  IconBrandWhatsapp,
} from "@tabler/icons-react"
import { Button } from "@components/ui/button"
import { Card } from "@components/particles/card"
import { addOrderItem } from "@lib/actions/orders"
import { formatPrice } from "@lib/format"
import type { PublicVwOfferCardsRow } from "@schemas/supazod"
import { Badge } from "@components/ui/badge"
import { useBagContentsStore } from "@/store/bagContentsStore"
import { useToastStore } from "@/store/toastStore"

export type OfferCardProps = {
  offer: Omit<PublicVwOfferCardsRow, "is_representative">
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
function safeExternalUrl(raw: string | null | undefined): string | null {
  if (raw == null || raw === "") return null
  const url = URL.parse(raw)
  if (url === null) return null
  if (url.protocol !== "https:" && url.protocol !== "http:") return null
  return url.toString()
}

export function OfferCard({ offer, priority }: OfferCardProps) {
  const name = offer.product_name ?? ""
  const href = `/products/${offer.product_slug}${offer.sku ? `?${new URLSearchParams({ sku: offer.sku })}` : ""}`

  const meta = [offer.brand_name, offer.storage, offer.color]
    .filter(Boolean)
    .join(" · ")

  const availability = availabilityOf(offer)

  return (
    <Card
      href={href}
      ariaLabel={`View ${name}`}
      title={name}
      meta={meta || undefined}
      badge={<OfferBadge offer={offer} />}
      actions={
        <>
          <OfferAction offer={offer} />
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
            {...(priority === undefined ? {} : { preload: priority })}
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
function OfferBadge({ offer }: Pick<OfferCardProps, "offer">) {
  if (offer.badge_label !== null && offer.badge_kind !== null) {
    return (
      <Badge
        size='sm'
        variant={offer.badge_kind === "new" ? "default" : "destructive"}
      >
        {offer.badge_label}
      </Badge>
    )
  }

  if (offer.condition_grade === null) return null
  return (
    <Badge size='sm' variant='secondary'>
      {offer.condition_grade}
    </Badge>
  )
}

/**
 * The price, and the strike only when there is genuinely something struck.
 *
 * `discount_pct` is the guard: the database emits it as null unless the list
 * price is above the selling price, so no comparison happens here. When demand
 * pushes the selling price ABOVE list, both simply do not render.
 */
function PriceRow({ offer }: Pick<OfferCardProps, "offer">) {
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
function availabilityOf(
  offer: Omit<PublicVwOfferCardsRow, "is_representative">,
): string | null {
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
function OfferAction({ offer }: Pick<OfferCardProps, "offer">) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const addToast = useToastStore(s => s.addToast)
  const added = useBagContentsStore(
    s => offer.offer_id !== null && s.offerToItem[offer.offer_id] !== undefined,
  )

  // Stable across renders so the button never receives a fresh function, which
  // would defeat memoisation on every card in the grid at once.
  const handleAdd = useCallback(() => {
    const offerId = offer.offer_id
    if (offerId === null) return
    setPending(true)
    void addOrderItem(offerId, 1)
      .then(result => {
        if (result.success) {
          router.refresh()
        } else {
          console.error({
            error: result.error,
            context: {
              function: "OfferCard.add",
              input_summary: { offerId },
              condition: "mutation failed",
            },
          })
          addToast({
            title: "Failed to add",
            description: result.error || "An unexpected error occurred.",
            type: "error",
          })
        }
        return result
      })
      .catch((error: unknown) => {
        console.error({
          error,
          context: {
            function: "OfferCard.add",
            input_summary: { offerId },
            condition: "mutation rejected",
          },
        })
        addToast({
          title: "Failed to add",
          description:
            error instanceof Error
              ? error.message
              : "An unexpected error occurred.",
          type: "error",
        })
      })
      .finally(() => {
        setPending(false)
      })
  }, [offer.offer_id, addToast, router])

  switch (offer.offer_type) {
    case "standard":
      return (
        <Button
          size='sm'
          className='gap-1.5'
          loading={pending}
          disabled={
            added || pending || offer.quantity == null || offer.quantity <= 0
          }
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
          className='gap-1.5 border-primary/40 text-primary hover:bg-primary/10'
          loading={pending}
          disabled={added || pending}
          onClick={handleAdd}
        >
          <IconClock className='size-4' aria-hidden='true' />
          {added ? "In your bag" : "Preorder"}
        </Button>
      )

    case "affiliate":
      return <AffiliateOfferButton offer={offer} />

    case "offsite":
      return <OffsiteOfferButton sourceUrl={offer.source_url} />

    default:
      return null
  }
}

function AffiliateOfferButton({ offer }: Pick<OfferCardProps, "offer">) {
  const safeUrl = safeExternalUrl(offer.source_url)
  const isWhatsappFallback = safeUrl?.startsWith("https://wa.me/") === true
  const label = isWhatsappFallback
    ? "Order on WhatsApp"
    : offer.source === null
      ? "View offer"
      : `Get it on ${offer.source}`
  return (
    <Button
      size='sm'
      variant='secondary'
      className='gap-1.5'
      disabled={!safeUrl}
      render={
        safeUrl ? (
          <a
            href={safeUrl}
            target='_blank'
            rel='noopener noreferrer nofollow'
          />
        ) : undefined
      }
    >
      {isWhatsappFallback ? (
        <IconBrandWhatsapp className='size-4' aria-hidden='true' />
      ) : (
        <IconExternalLink className='size-4' aria-hidden='true' />
      )}
      {label}
    </Button>
  )
}

function OffsiteOfferButton({ sourceUrl }: { sourceUrl: string | null }) {
  const safeUrl = safeExternalUrl(sourceUrl)
  return (
    <Button
      size='sm'
      variant='secondary'
      className='gap-1.5'
      disabled={!safeUrl}
      render={
        safeUrl ? (
          <a href={safeUrl} target='_blank' rel='noopener noreferrer' />
        ) : undefined
      }
    >
      <IconBrandWhatsapp className='size-4' aria-hidden='true' />
      Order on WhatsApp
    </Button>
  )
}
