import {
  publicAttributesRowSchema,
  publicBagTypeSchema,
  publicBrandsRowSchema,
  publicCategoriesRowSchema,
  publicColorDictionaryRowSchema,
  publicConditionGradeSchema,
  publicOffersRowSchema,
  publicOrderItemsRowSchema,
  publicProductsRowSchema,
  publicProductVariantsRowSchema,
  publicVwOfferCardsRowSchema,
  publicVwProductReviewsStatsRowSchema,
  z,
} from "@schemas/supazod"

// The RPC emits attributes as an array of { label, value } spec pairs; label
// is the public.attributes catalog entry's name.
export const pdpAttributeSchema = z.object({
  label: publicAttributesRowSchema.shape.name,
  value: z.unknown(),
})

export const pdpAttributesSchema = z.array(pdpAttributeSchema).nullish()

// Known JSON payload — the only hand-authored shape permitted
export const offerMetadataSchema = z.object({
  cosmetic_notes: z.string().nullable().optional(),
  defects: z.array(z.string()).nullable().optional(),
  highlights: z.array(z.string()).nullable().optional(),
  battery_cycle_count: z.number().nullable().optional(),
})

// Per-offer call-to-action, resolved entirely in get_pdp_data. The UI renders
// this verbatim (known JSON Exception: hand-authored shape for jsonb output).
// - add_to_bag: bag_type says which bag; url is null
// - external:   url is the affiliate link (source_url), label "Get it on {Source}"
// - whatsapp:   url is the DB-assembled wa.me deep link
export const pdpOfferCtaSchema = z.object({
  kind: z.enum(["add_to_bag", "external", "whatsapp"]),
  bag_type: publicBagTypeSchema.nullable(),
  label: z.string(),
  url: z.string().nullable(),
})

// get_pdp_data RPC returns an untyped jsonb. Composed exclusively from
// generated SupaZod base sub-schemas under the known JSON Exception.
// source_url is intentionally absent: provenance never reaches the customer.
// The affiliate link (when applicable) is surfaced only through cta.url.
export const pdpActiveOfferSchema = z.object({
  offer_id: publicOffersRowSchema.shape.id,
  sku: publicOffersRowSchema.shape.sku,
  condition: publicOffersRowSchema.shape.condition,
  battery_health: publicOffersRowSchema.shape.battery_health,
  list_price: publicOffersRowSchema.shape.list_price,
  sale_price: publicOffersRowSchema.shape.sale_price,
  msrp: publicOffersRowSchema.shape.msrp,
  // DB-computed savings vs new (msrp - price). get_pdp_data always emits these;
  // optional because sibling offers (get_offer_siblings) don't. No client math.
  savings_amount: publicOffersRowSchema.shape.sale_price.optional(),
  savings_pct: z.number().optional(),
  inventory_level: publicOffersRowSchema.shape.quantity,
  images: publicOffersRowSchema.shape.images,
  metadata: offerMetadataSchema.nullable().optional(),
  includes: publicOffersRowSchema.shape.includes,
  offer_type: publicOffersRowSchema.shape.offer_type,
  // Preorder deposit, DB-computed (null for non-preorder). No client math.
  deposit: publicOffersRowSchema.shape.sale_price.nullable(),
  cta: pdpOfferCtaSchema,
  // The collection badge the database composed, already carrying its discount
  // percentage where one applies. The client prints it and never parses it.
  badge_label: publicVwOfferCardsRowSchema.shape.badge_label.optional(),
  discount_badge: publicVwOfferCardsRowSchema.shape.badge_label.optional(),
})

export const pdpSiblingVariantSchema = z.object({
  product_id: publicProductVariantsRowSchema.shape.id,
  storage: publicProductVariantsRowSchema.shape.storage,
  color: publicProductVariantsRowSchema.shape.color,
  color_hex: publicColorDictionaryRowSchema.shape.hex_code
    .nullable()
    .optional(),
  color_is_light: publicColorDictionaryRowSchema.shape.is_light
    .nullable()
    .optional(),
  image: publicProductsRowSchema.shape.image.nullable().optional(),
  slug: publicProductVariantsRowSchema.shape.slug,
  offers: z.array(pdpActiveOfferSchema),
})

export const getPdpDataRpcResponseSchema = z.object({
  product_id: publicProductsRowSchema.shape.id,
  product_name: publicProductsRowSchema.shape.name,
  product_slug: publicProductsRowSchema.shape.slug,
  description: publicProductsRowSchema.shape.description,
  image: publicProductsRowSchema.shape.image,
  attributes: pdpAttributesSchema,
  brand: publicBrandsRowSchema.pick({ name: true, slug: true }),
  category: publicCategoriesRowSchema.pick({ name: true, slug: true }),
  seo: z.object({
    title: publicProductVariantsRowSchema.shape.seo_title,
    description: publicProductVariantsRowSchema.shape.seo_description,
  }),
  reviews: z.object({
    average_rating: publicVwProductReviewsStatsRowSchema.shape.average_rating,
    total_reviews: publicVwProductReviewsStatsRowSchema.shape.total_reviews,
  }),
  variants: z.array(pdpSiblingVariantSchema),
})

// Flattened output of getStorefrontPDP (src/lib/data/offers.ts): offers are
// spread from the RPC and enriched with the parent variant's color/storage
// plus notes extracted from metadata.
export const activeOfferSchema = pdpActiveOfferSchema.extend({
  color: publicProductVariantsRowSchema.shape.color.optional(),
  storage: publicProductVariantsRowSchema.shape.storage.optional(),
  product_id: publicProductVariantsRowSchema.shape.id.optional(),
})

// get_offer_siblings emits the same per-offer shape as get_pdp_data (offer
// fields + the variant's color/storage), so a sibling unit IS an active offer.
// It carries one thing extra: `order_item_id`, the caller's own bag line for
// that offer, or null. Callers partition on it rather than asking a second
// question about what the shopper owns — a second answer is a second bag.
export const offerSiblingSchema = activeOfferSchema.extend({
  order_item_id: publicOrderItemsRowSchema.shape.id.nullable(),
})
export type OfferSibling = z.infer<typeof offerSiblingSchema>
export const offerSiblingsResponseSchema = z.array(offerSiblingSchema)

/**
 * A CAPPED group: the units worth painting in a drawer, plus a pointer to the
 * rest.
 *
 * `units` holds every OWNED unit and as much of the available tail as the cap
 * allows. Owned is never cut — hiding one would hide money the shopper is about
 * to pay — so a group can exceed the cap when they hold more than that.
 *
 * `remaining` counts what was left out; `more` names where it lives. It is the
 * first unit the cap dropped, so the destination is something they have NOT
 * seen and its CTA reads Add rather than Remove. Null exactly when nothing was
 * left out, so a caller renders the pointer on its presence alone.
 *
 * `more` is an IDENTITY, not a URL: the storefront, the KMP app and the
 * WhatsApp flow route differently, so each maps `product_slug` + `sku` to its
 * own navigation.
 */
export const offerSiblingGroupSchema = z.object({
  units: offerSiblingsResponseSchema,
  remaining: z.number().int().nonnegative(),
  more: z
    .object({
      product_slug: publicProductsRowSchema.shape.slug,
      sku: publicOffersRowSchema.shape.sku,
    })
    .nullable(),
})
export type OfferSiblingGroup = z.infer<typeof offerSiblingGroupSchema>

// get_bag_siblings answers for a whole bag at once, keyed by the same
// `product_id` the drawer groups its lines by, so a caller indexes straight in.
export const bagSiblingsResponseSchema = z.record(
  publicProductsRowSchema.shape.id,
  offerSiblingGroupSchema,
)
export type BagSiblings = z.infer<typeof bagSiblingsResponseSchema>

// Sibling variant after flattening: offers are hoisted into active_offers.
export const siblingVariantSchema = pdpSiblingVariantSchema.omit({
  offers: true,
})

// Catalog filter state composed strictly from SupaZod base sub-schemas.
export const catalogFiltersSchema = z.object({
  category: z.array(publicCategoriesRowSchema.shape.slug).optional(),
  brand: z.array(publicBrandsRowSchema.shape.slug).optional(),
  condition: z.array(publicConditionGradeSchema).optional(),
  storage: z.array(publicProductVariantsRowSchema.shape.storage).optional(),
  color_family: z.array(publicColorDictionaryRowSchema.shape.family).optional(),
  attributes: z.record(z.string(), z.array(z.string())).optional(),
  priceMin: publicOffersRowSchema.shape.list_price.optional(),
  priceMax: publicOffersRowSchema.shape.list_price.optional(),
  hasDiscount: z.boolean().optional(),
})

export type CatalogFilters = z.infer<typeof catalogFiltersSchema>
