import { CollectionRail } from "@/app/(store)/_components/collection-rail"
import { promoPayloadSchema } from "@/app/(store)/_components/promo-card"
import { publicVwOfferCardsRowSchema } from "@schemas/supazod"
import type { PublicVwHomepageCollectionsRow } from "@schemas/supazod"

export type CollectionRailSectionProps = {
  priority?: boolean
  collection: PublicVwHomepageCollectionsRow
}

/**
 * Turns one row of `vw_homepage_collections` into a rail.
 *
 * THE NESTED PARSE HAPPENS HERE because this is where the nested payload first
 * becomes data anyone renders. The row itself was validated when it was fetched,
 * but `items` and `promo` are jsonb inside it — codegen types both as `Json`, so
 * they arrive unvalidated no matter how good the outer schema is.
 *
 * A failure is contained rather than fatal: a malformed payload drops that one
 * rail and logs, instead of taking down a homepage that has five other sections
 * on it. That is a deliberate exception to "fail loudly" — the homepage is not a
 * transaction, and an unrenderable rail is not a reason to serve nothing.
 */
export function CollectionRailSection({
  collection,
  priority = false,
}: CollectionRailSectionProps) {
  const parsedItems = publicVwOfferCardsRowSchema
    .omit({ is_representative: true })
    .array()
    .safeParse(collection.items)

  if (!parsedItems.success) {
    console.error({
      context: {
        function: "CollectionRailSection",
        input_summary: { slug: collection.slug },
        condition: "invalid collection items",
      },
      error: parsedItems.error.message,
    })
    return null
  }

  // A collection without a promo is the common case, not an error, so an absent
  // payload parses to null rather than logging.
  const parsedPromo =
    collection.promo == null
      ? null
      : promoPayloadSchema.safeParse(collection.promo)

  if (parsedPromo !== null && !parsedPromo.success) {
    console.error({
      context: {
        function: "CollectionRailSection",
        input_summary: { slug: collection.slug },
        condition: "invalid promo",
      },
      error: parsedPromo.error.message,
    })
  }

  return (
    <CollectionRail
      priority={priority}
      slug={collection.slug ?? ""}
      title={collection.title ?? ""}
      subtitle={collection.subtitle}
      offers={parsedItems.data}
      shownCount={collection.shown_count ?? parsedItems.data.length}
      totalCount={collection.total_count ?? parsedItems.data.length}
      endsAt={collection.has_timer === true ? collection.ends_at : null}
      badgeKind={collection.badge_kind}
      badgeText={collection.badge_text}
      promoKind={collection.promo_kind}
      promo={parsedPromo?.success === true ? parsedPromo.data : null}
    />
  )
}
